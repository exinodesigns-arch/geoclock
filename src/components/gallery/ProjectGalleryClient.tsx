
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getAuthenticatedUser, type User } from "@/lib/users";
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
import { Upload, Trash2, Loader2, User as UserIcon, Calendar } from "lucide-react";
import { format } from "date-fns";

type GalleryItem = {
    id: string;
    imageUrl: string;
    storagePath: string;
    description: string;
    uploadedBy: string;
    uploaderId: string;
    uploadedAt: Timestamp;
}

export function ProjectGalleryClient() {
    const [user, setUser] = useState<User | null>(null);
    const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const [fileToUpload, setFileToUpload] = useState<File | null>(null);
    const [description, setDescription] = useState("");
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
        
        const fetchGalleryItems = async () => {
            setIsLoading(true);
            const q = query(collection(db, "gallery"), orderBy("uploadedAt", "desc"));
            const querySnapshot = await getDocs(q);
            const items = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GalleryItem));
            setGalleryItems(items);
            setIsLoading(false);
        }

        fetchGalleryItems();
    }, [user]);

    const resetDialogState = () => {
        setFileToUpload(null);
        setDescription("");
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
        if (!fileToUpload || !user) {
            toast({ variant: "destructive", title: "Upload Error", description: "No file selected or user not found." });
            return;
        }
        setIsUploading(true);

        try {
            const storagePath = `gallery/${Date.now()}_${fileToUpload.name}`;
            const storageRef = ref(storage, storagePath);
            const snapshot = await uploadBytes(storageRef, fileToUpload);
            const imageUrl = await getDownloadURL(snapshot.ref);

            const newItem = {
                imageUrl,
                storagePath,
                description,
                uploadedBy: user.name,
                uploaderId: user.id,
                uploadedAt: serverTimestamp(),
            };

            const docRef = await addDoc(collection(db, "gallery"), newItem);
            
            // Add new item to local state to avoid refetch
            setGalleryItems(prev => [{ id: docRef.id, ...newItem, uploadedAt: Timestamp.now() }, ...prev]);
            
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

    const handleDelete = async (item: GalleryItem) => {
        if (!user || user.role !== 'admin') {
            toast({ variant: "destructive", title: "Permission Denied", description: "You are not authorized to delete photos." });
            return;
        }
        if (!confirm("Are you sure you want to delete this photo? This action cannot be undone.")) return;

        try {
            // Delete from storage
            const storageRef = ref(storage, item.storagePath);
            await deleteObject(storageRef);

            // Delete from firestore
            await deleteDoc(doc(db, "gallery", item.id));

            setGalleryItems(prev => prev.filter(i => i.id !== item.id));
            toast({ variant: "destructive", title: "Photo Deleted", description: "The photo has been removed from the gallery." });

        } catch(error) {
            console.error("Error deleting photo:", error);
            toast({ variant: "destructive", title: "Deletion Failed", description: "Could not delete the photo. Please try again." });
        }
    }


    return (
        <>
            <div className="flex justify-end">
                <Button onClick={() => setIsDialogOpen(true)}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload Photo
                </Button>
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {[...Array(8)].map((_, i) => (
                        <Skeleton key={i} className="h-64 w-full" />
                    ))}
                </div>
            ) : galleryItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-16 border rounded-lg bg-card text-card-foreground">
                    <CardTitle>The Gallery is Empty</CardTitle>
                    <p className="text-muted-foreground mt-2">Be the first to upload a photo!</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {galleryItems.map(item => (
                        <Card key={item.id} className="overflow-hidden flex flex-col group">
                            <CardHeader className="p-0 relative">
                                <Image 
                                    src={item.imageUrl}
                                    alt={item.description || "Project gallery image"}
                                    width={400}
                                    height={300}
                                    className="aspect-video w-full object-cover"
                                    data-ai-hint="construction site"
                                />
                                {user?.role === 'admin' && (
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
                                <p className="text-sm text-foreground">{item.description || "No description."}</p>
                            </CardContent>
                            <CardFooter className="p-4 pt-0 text-xs text-muted-foreground flex flex-col items-start gap-2">
                                <div className="flex items-center gap-2">
                                    <UserIcon className="h-3 w-3" />
                                    <span>{item.uploadedBy}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-3 w-3" />
                                    <span>{item.uploadedAt ? format(item.uploadedAt.toDate(), "PPP") : "Just now"}</span>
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
                            Select an image file and add a description. The photo will be visible to all site managers.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                         <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                            {fileToUpload ? `Selected: ${fileToUpload.name}` : "Choose Image"}
                        </Button>
                        <Input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept="image/png, image/jpeg, image/webp"
                            onChange={handleFileSelect}
                        />
                       
                        <Textarea 
                            placeholder="Add a description for the photo..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            maxLength={200}
                        />

                        <Button onClick={handleUpload} disabled={!fileToUpload || isUploading} className="w-full">
                            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                            {isUploading ? "Uploading..." : "Upload"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    )
}
