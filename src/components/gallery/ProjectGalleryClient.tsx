
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, getUsers, type User } from "@/lib/users";
import { getWorksites, type Worksite } from "@/lib/worksites";
import { db, storage } from "@/lib/firebase";
import { collection, addDoc, getDocs, deleteDoc, doc, serverTimestamp, Timestamp, query, orderBy } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { Upload, Trash2, Loader2, User as UserIcon, Calendar, Landmark, Camera, LogIn, LogOut } from "lucide-react";
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "../ui/badge";

type UploadedItem = {
    id: string;
    imageUrl: string;
    storagePath: string;
    description: string;
    uploadedBy: string;
    uploaderId: string;
    uploadedAt: Timestamp;
    projectId: string;
    projectName: string;
}

type AttendanceItem = {
    userId: string;
    status: 'Clocked In' | 'Clocked Out';
    time: Timestamp;
    photo: string | null;
    worksiteName: string;
};

type CombinedItem = {
    id: string;
    type: 'gallery' | 'attendance';
    imageUrl: string;
    storagePath?: string;
    description?: string;
    actorName: string;
    actorId: string;
    timestamp: Timestamp;
    projectId: string;
    projectName: string;
    attendanceStatus?: 'Clocked In' | 'Clocked Out';
}

export function ProjectGalleryClient() {
    const [user, setUser] = useState<User | null>(null);
    const [worksites, setWorksites] = useState<Worksite[]>([]);
    const [combinedItems, setCombinedItems] = useState<CombinedItem[]>([]);
    const [filteredItems, setFilteredItems] = useState<CombinedItem[]>([]);
    const [selectedProjectId, setSelectedProjectId] = useState<string>("all");
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [viewingImage, setViewingImage] = useState<string | null>(null);

    const [fileToUpload, setFileToUpload] = useState<File | null>(null);
    const [description, setDescription] = useState("");
    const [uploadProjectId, setUploadProjectId] = useState<string>("");
    const fileInputRef = useRef<HTMLInputElement>(null);

    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        const authUser = getAuthenticatedUser();
        if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'site-engineer')) {
            toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
            router.push("/dashboard");
            return;
        }
        setUser(authUser);
    }, [router, toast]);
    
    useEffect(() => {
        if (!user) return;
        
        const fetchInitialData = async () => {
            setIsLoading(true);
            try {
                const [sites, users, gallerySnapshot, attendanceSnapshot] = await Promise.all([
                    getWorksites(),
                    getUsers(),
                    getDocs(query(collection(db, "gallery"), orderBy("uploadedAt", "desc"))),
                    getDocs(query(collection(db, "attendance"), orderBy("time", "desc"))),
                ]);

                const usersMap = new Map(users.map(u => [u.id, u]));
                const worksitesMap = new Map(sites.map(w => [w.id, w]));
                
                setWorksites(sites);
                
                const galleryItems: CombinedItem[] = gallerySnapshot.docs.map(doc => {
                    const data = { id: doc.id, ...doc.data() } as UploadedItem;
                    return {
                        id: data.id,
                        type: 'gallery',
                        imageUrl: data.imageUrl,
                        storagePath: data.storagePath,
                        description: data.description,
                        actorName: data.uploadedBy,
                        actorId: data.uploaderId,
                        timestamp: data.uploadedAt,
                        projectId: data.projectId,
                        projectName: data.projectName,
                    }
                });

                const attendanceItems: CombinedItem[] = attendanceSnapshot.docs.flatMap(doc => {
                    const data = doc.data() as AttendanceItem;
                    const actor = usersMap.get(data.userId);
                    const project = sites.find(s => s.name === data.worksiteName);
                    
                    if (data.photo && actor && project) {
                         return [{
                            id: doc.id,
                            type: 'attendance',
                            imageUrl: data.photo,
                            actorName: actor.name,
                            actorId: actor.id,
                            timestamp: data.time,
                            projectId: project.id,
                            projectName: project.name,
                            attendanceStatus: data.status,
                        }];
                    }
                    return [];
                });
                
                const allItems = [...galleryItems, ...attendanceItems].sort((a,b) => b.timestamp.toMillis() - a.timestamp.toMillis());

                setCombinedItems(allItems);
                setFilteredItems(allItems);

            } catch (error) {
                console.error("Failed to fetch gallery data", error);
                toast({variant: "destructive", title: "Error", description: "Could not load all photo data."});
            } finally {
                setIsLoading(false);
            }
        }

        fetchInitialData();
    }, [user, toast]);

    useEffect(() => {
        if (selectedProjectId === "all") {
            setFilteredItems(combinedItems);
        } else {
            setFilteredItems(combinedItems.filter(item => item.projectId === selectedProjectId));
        }
    }, [selectedProjectId, combinedItems]);

    const resetDialogState = () => {
        setFileToUpload(null);
        setDescription("");
        setUploadProjectId("");
        if(fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }
    
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
             if (file.size > 5 * 1024 * 1024) { // 5MB limit
                toast({ variant: "destructive", title: "File too large", description: "Please select an image smaller than 5MB." });
                return;
            }
            setFileToUpload(file);
        }
    };

    const handleUpload = async () => {
        if (!fileToUpload || !user || !uploadProjectId) {
            toast({ variant: "destructive", title: "Upload Error", description: "Please select a project and an image file." });
            return;
        }
        setIsUploading(true);

        const selectedWorksite = worksites.find(w => w.id === uploadProjectId);
        if (!selectedWorksite) {
             toast({ variant: "destructive", title: "Project not found." });
             setIsUploading(false);
             return;
        }

        try {
            const storagePath = `gallery/${Date.now()}_${fileToUpload.name}`;
            const storageRef = ref(storage, storagePath);
            const snapshot = await uploadBytes(storageRef, fileToUpload);
            const imageUrl = await getDownloadURL(snapshot.ref);
            
            const newDocRef = doc(collection(db, "gallery"));
            const newItemData: UploadedItem = {
                id: newDocRef.id,
                imageUrl,
                storagePath,
                description,
                uploadedBy: user.name,
                uploaderId: user.id,
                projectId: selectedWorksite.id,
                projectName: selectedWorksite.name,
                uploadedAt: Timestamp.now(),
            };

            await setDoc(newDocRef, newItemData);

            const newItemForState: CombinedItem = {
                id: newDocRef.id,
                type: 'gallery',
                imageUrl,
                storagePath,
                description,
                actorName: user.name,
                actorId: user.id,
                timestamp: newItemData.uploadedAt,
                projectId: selectedWorksite.id,
                projectName: selectedWorksite.name,
            };
            
            setCombinedItems(prev => [newItemForState, ...prev]);
            
            toast({ title: "Upload Successful", description: "Your photo has been added to the gallery." });
            setIsDialogOpen(false);
            resetDialogState();

        } catch (error) {
            console.error("Error uploading photo:", error);
            toast({ variant: "destructive", title: "Upload Failed", description: "There was an error uploading your photo. Please try again." });
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (item: CombinedItem) => {
        if (!user || user.role !== 'admin' || item.type !== 'gallery' || !item.storagePath) {
            toast({ variant: "destructive", title: "Permission Denied", description: "You can only delete manually uploaded gallery photos." });
            return;
        }
        if (!confirm("Are you sure you want to delete this photo? This action cannot be undone.")) return;

        try {
            const storageRef = ref(storage, item.storagePath);
            await deleteObject(storageRef);

            await deleteDoc(doc(db, "gallery", item.id));

            setCombinedItems(prev => prev.filter(i => i.id !== item.id));
            toast({ variant: "destructive", title: "Photo Deleted", description: "The photo has been removed from the gallery." });

        } catch(error) {
            console.error("Error deleting photo:", error);
            toast({ variant: "destructive", title: "Deletion Failed", description: "Could not delete the photo. Please try again." });
        }
    }


    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="w-full sm:w-auto">
                    <Select value={selectedProjectId} onValueChange={setSelectedProjectId} disabled={isLoading}>
                         <SelectTrigger className="w-full sm:w-[280px]">
                            <SelectValue placeholder="Filter by project..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Projects</SelectItem>
                             {worksites.map((site) => (
                                <SelectItem key={site.id} value={site.id}>
                                {site.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <Button onClick={() => setIsDialogOpen(true)} disabled={worksites.length === 0}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload Photo
                </Button>
            </div>

            {isLoading ? (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {[...Array(8)].map((_, i) => (
                        <Skeleton key={i} className="h-64 w-full" />
                    ))}
                </div>
            ) : filteredItems.length === 0 ? (
                <div className="mt-6 flex flex-col items-center justify-center text-center py-16 border rounded-lg bg-card text-card-foreground">
                    <CardTitle>The Gallery is Empty</CardTitle>
                    <p className="text-muted-foreground mt-2">{selectedProjectId === "all" ? "Be the first to upload a photo!" : "No photos found for this project."}</p>
                    {worksites.length === 0 && (
                         <p className="text-muted-foreground mt-1">You must add a project before you can upload photos.</p>
                    )}
                </div>
            ) : (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {filteredItems.map(item => (
                        <Card key={item.id} className="overflow-hidden flex flex-col group">
                            <CardHeader className="p-0 relative">
                                <button onClick={() => setViewingImage(item.imageUrl)} className="block w-full aspect-video">
                                <Image 
                                    src={item.imageUrl}
                                    alt={item.description || "Project gallery image"}
                                    width={400}
                                    height={300}
                                    className="w-full h-full object-cover"
                                    data-ai-hint="construction site"
                                />
                                </button>
                                {user?.role === 'admin' && item.type === 'gallery' && (
                                    <Button
                                        variant="destructive"
                                        size="icon"
                                        className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => handleDelete(item)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                )}
                            </CardHeader>
                            <CardContent className="p-4 flex-grow">
                                {item.type === 'attendance' ? (
                                    <div className="flex items-center gap-2">
                                        <Badge variant={item.attendanceStatus === 'Clocked In' ? 'default' : 'destructive'} className={item.attendanceStatus === 'Clocked In' ? 'bg-green-600' : ''}>
                                            {item.attendanceStatus === 'Clocked In' ? <LogIn className="mr-1 h-3 w-3" /> : <LogOut className="mr-1 h-3 w-3" />}
                                            {item.attendanceStatus}
                                        </Badge>
                                        <p className="text-sm text-foreground truncate">{item.actorName}</p>
                                    </div>
                                ) : (
                                    <p className="text-sm text-foreground">{item.description || "No description."}</p>
                                )}
                            </CardContent>
                            <CardFooter className="p-4 pt-0 text-xs text-muted-foreground flex flex-col items-start gap-2">
                                <div className="flex items-center gap-2">
                                    <Landmark className="h-3 w-3" />
                                    <span>{item.projectName}</span>
                                </div>
                                 <div className="flex items-center gap-2">
                                    {item.type === 'gallery' ? <UserIcon className="h-3 w-3" /> : <Camera className="h-3 w-3" />}
                                    <span>{item.type === 'gallery' ? 'Uploaded by' : 'Photo by'}: {item.actorName}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-3 w-3" />
                                    <span>{item.timestamp ? format(item.timestamp.toDate(), "PPP p") : "Just now"}</span>
                                </div>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            )}


            <Dialog open={isDialogOpen} onOpenChange={(open) => {
                setIsDialogOpen(open);
                if(!open) {
                    resetDialogState();
                }
            }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Upload a New Photo</DialogTitle>
                        <DialogDescription>
                            Select a project and an image file, then add a description. The photo will be visible to all site managers.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <Select onValueChange={setUploadProjectId} value={uploadProjectId} disabled={isUploading || worksites.length === 0}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a project for the photo" />
                            </SelectTrigger>
                            <SelectContent>
                                {worksites.map((site) => (
                                    <SelectItem key={site.id} value={site.id}>
                                        {site.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                         <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                            {fileToUpload ? `Selected: ${fileToUpload.name}` : "Choose Image"}
                        </Button>
                        <Input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept="image/png, image/jpeg, image/webp"
                            onChange={handleFileSelect}
                            disabled={isUploading}
                        />
                       
                        <Textarea 
                            placeholder="Add a description for the photo..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            maxLength={200}
                            disabled={isUploading}
                        />

                        <Button onClick={handleUpload} disabled={!fileToUpload || !uploadProjectId || isUploading} className="w-full">
                            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                            {isUploading ? "Uploading..." : "Upload"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

             <Dialog open={!!viewingImage} onOpenChange={() => setViewingImage(null)}>
                <DialogContent className="p-0 border-0 max-w-3xl bg-transparent shadow-none">
                    <DialogHeader className="sr-only">
                        <DialogTitle>Enlarged Photo</DialogTitle>
                    </DialogHeader>
                    <Image 
                        src={viewingImage || "https://placehold.co/800x600.png"} 
                        alt="Enlarged gallery photo" 
                        width={800} 
                        height={600} 
                        className="w-full h-auto object-contain rounded-lg"
                    />
                </DialogContent>
            </Dialog>
        </>
    )
}

    