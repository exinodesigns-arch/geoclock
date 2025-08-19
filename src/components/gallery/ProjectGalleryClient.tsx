
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, type User } from "@/lib/users";
import { getWorksites, type Worksite } from "@/lib/worksites";
import { db, storage } from "@/lib/firebase";
import { collection, addDoc, getDocs, deleteDoc, doc, serverTimestamp, Timestamp, query, orderBy, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "../ui/skeleton";
import Image from "next/image";
import { Upload, Trash2, Loader2, User as UserIcon, Calendar, Landmark, Camera, LogIn, LogOut, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Minus, Plus, Square } from "lucide-react";
import { format, isSameDay, addDays, subDays } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "../ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { getUsers } from "@/lib/users";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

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

type GroupedItems = Map<string, { projectName: string; items: CombinedItem[] }>;
type ViewSize = "small" | "medium" | "large";


export function ProjectGalleryClient() {
    const [user, setUser] = useState<User | null>(null);
    const [worksites, setWorksites] = useState<Worksite[]>([]);
    const [groupedItems, setGroupedItems] = useState<GroupedItems>(new Map());
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [viewingImage, setViewingImage] = useState<string | null>(null);
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);
    const [viewSize, setViewSize] = useState<ViewSize>("medium");


    const [fileToUpload, setFileToUpload] = useState<File | null>(null);
    const [description, setDescription] = useState("");
    const [uploadProjectId, setUploadProjectId] = useState<string>("");
    const fileInputRef = useRef<HTMLInputElement>(null);

    const router = useRouter();
    const { toast } = useToast();
    
    // Set initial date on client to avoid hydration mismatch
    useEffect(() => {
        setSelectedDate(new Date());
    }, []);

    useEffect(() => {
        const authUser = getAuthenticatedUser();
        if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'site-engineer')) {
            toast({ variant: "destructive", title: "Unauthorized", description: "You do not have access to this page." });
            router.push("/dashboard");
            return;
        }
        setUser(authUser);
    }, [router, toast]);
    
    const fetchAndGroupData = async () => {
        if (!user || !selectedDate) return;
        setIsLoading(true);
        try {
            const [sites, users, gallerySnapshot, attendanceSnapshot] = await Promise.all([
                getWorksites(),
                getUsers(),
                getDocs(query(collection(db, "gallery"), orderBy("uploadedAt", "desc"))),
                getDocs(query(collection(db, "attendance"), orderBy("time", "desc"))),
            ]);

            const usersMap = new Map(users.map(u => [u.id, u]));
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
            
            const allItems = [...galleryItems, ...attendanceItems];
            
            const dailyItems = allItems.filter(item => isSameDay(item.timestamp.toDate(), selectedDate));
            dailyItems.sort((a, b) => b.timestamp.toMillis() - a.timestamp.toMillis());
            
            const groups: GroupedItems = new Map();
            dailyItems.forEach(item => {
                if (!item.projectId) return;

                if (!groups.has(item.projectId)) {
                    groups.set(item.projectId, { projectName: item.projectName, items: [] });
                }
                groups.get(item.projectId)!.items.push(item);
            });

            setGroupedItems(groups);

        } catch (error) {
            console.error("Failed to fetch gallery data", error);
            toast({variant: "destructive", title: "Error", description: "Could not load all photo data."});
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        if(user && selectedDate) {
            fetchAndGroupData();
        }
    }, [user, selectedDate, toast]);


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
            
            await fetchAndGroupData(); // Refetch all data to update the view
            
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

            await fetchAndGroupData(); // Refetch to update UI
            toast({ variant: "destructive", title: "Photo Deleted", description: "The photo has been removed from the gallery." });

        } catch(error) {
            console.error("Error deleting photo:", error);
            toast({ variant: "destructive", title: "Deletion Failed", description: "Could not delete the photo. Please try again." });
        }
    }
    
    const gridClasses = {
      small: "grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10",
      medium: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
      large: "grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
    };

    return (
        <>
            <div className="space-y-4">
                 <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => setSelectedDate(d => d ? subDays(d, 1) : null)}>
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className="w-[280px] justify-start text-left font-normal">
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <CalendarPicker
                                    mode="single"
                                    selected={selectedDate || undefined}
                                    onSelect={(date) => setSelectedDate(date || null)}
                                    initialFocus
                                    disabled={(date) => date > new Date() || date < new Date("2000-01-01")}
                                />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="icon" onClick={() => setSelectedDate(d => d ? addDays(d, 1) : null)}>
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                     <div className="flex items-center gap-2">
                         <ToggleGroup type="single" value={viewSize} onValueChange={(value: ViewSize) => {if(value) setViewSize(value)}}>
                            <ToggleGroupItem value="small" aria-label="Small view"><Minus className="h-4 w-4"/></ToggleGroupItem>
                            <ToggleGroupItem value="medium" aria-label="Medium view"><Square className="h-4 w-4"/></ToggleGroupItem>
                            <ToggleGroupItem value="large" aria-label="Large view"><Plus className="h-4 w-4"/></ToggleGroupItem>
                        </ToggleGroup>
                        <Button onClick={() => setIsDialogOpen(true)} disabled={worksites.length === 0}>
                            <Upload className="mr-2 h-4 w-4" />
                            Upload Photo
                        </Button>
                     </div>
                </div>
            </div>

            {isLoading ? (
                <div className="mt-6 space-y-4">
                    {[...Array(3)].map((_, i) => (
                        <Skeleton key={i} className="h-48 w-full" />
                    ))}
                </div>
            ) : groupedItems.size === 0 ? (
                <div className="mt-6 flex flex-col items-center justify-center text-center py-16 border rounded-lg bg-card text-card-foreground">
                    <CardTitle>No Photos Found</CardTitle>
                    <p className="text-muted-foreground mt-2">
                        No photos were found for {selectedDate ? format(selectedDate, 'PPP') : 'the selected date'}. Try another date.
                    </p>
                </div>
            ) : (
                <div className="mt-6 space-y-8">
                    {Array.from(groupedItems.entries()).map(([projectId, { projectName, items }]) => (
                        <div key={projectId} className="space-y-4">
                             <h2 className="text-2xl font-bold tracking-tight">{projectName}</h2>
                             <div className={cn("grid gap-6", gridClasses[viewSize])}>
                                {items.map(item => (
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
                        </div>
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

    