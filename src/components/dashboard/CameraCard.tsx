
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, AlertTriangle, Clock, LogIn, LogOut, Loader2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "../ui/badge";
import { format, formatDistanceToNow } from "date-fns";

type CameraCardProps = {
  attendanceStatus: "Clocked In" | "Clocked Out";
  clockInTime: number | null;
  onPhotoTaken: (imageDataUrl: string | null) => void;
  isProcessing: boolean;
  worksiteName: string;
};

export function CameraCard({
  attendanceStatus,
  clockInTime,
  onPhotoTaken,
  isProcessing,
  worksiteName,
}: CameraCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  const { toast } = useToast();
  const isClockedIn = attendanceStatus === "Clocked In";

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = useCallback(() => {
    // Use the stream from the ref to avoid dependency issues
    setStream(currentStream => {
        if (currentStream) {
            currentStream.getTracks().forEach((track) => track.stop());
        }
        return null;
    });
    setIsCameraOn(false);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);
  
  const startCamera = useCallback(async () => {
    // Always stop the previous stream
    stopCamera();

    if (!("mediaDevices" in navigator && "getUserMedia" in navigator.mediaDevices)) {
      setHasCameraPermission(false);
      return;
    }
    
    setHasCameraPermission(null); // Set to loading state
    const facingMode = isClockedIn ? "environment" : "user";

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facingMode },
      });
      setHasCameraPermission(true);
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
      setIsCameraOn(true);
    } catch (error) {
      console.error("Camera error:", error);
      setHasCameraPermission(false);
      toast({
        variant: "destructive",
        title: "Camera Access Denied",
        description: `Please enable camera permissions to ${isClockedIn ? 'clock out' : 'clock in'}.`,
      });
    }
  }, [isClockedIn, toast, stopCamera]);
  
  useEffect(() => {
    if (isProcessing) {
      if(isCameraOn) stopCamera();
    } else {
      startCamera();
    }
    
    // Cleanup function to stop the camera when the component unmounts
    return () => {
      stopCamera();
    };
  }, [isProcessing]);


  const handleCapture = () => {
    if (videoRef.current && canvasRef.current && isCameraOn) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (context) {
        // Flip the image horizontally for front-facing camera
        if (isClockedIn === false) { // only for clock-in (selfie)
          context.translate(video.videoWidth, 0);
          context.scale(-1, 1);
        }
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        const imageDataUrl = canvas.toDataURL("image/webp");
        onPhotoTaken(imageDataUrl);
        stopCamera();
      }
    } else {
        toast({
            variant: "destructive",
            title: "Camera Not Ready",
            description: "Please wait for the camera to start before capturing.",
        });
    }
  };

  const handleManualClockInOut = () => {
    onPhotoTaken(null);
  };
  
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        onPhotoTaken(dataUrl);
      };
      reader.readAsDataURL(file);
    }
  };


  const clockedInDuration = clockInTime
    ? formatDistanceToNow(new Date(clockInTime), { addSuffix: true })
    : "";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{isClockedIn ? `Clock Out from ${worksiteName}` : `Clock In at ${worksiteName}`}</CardTitle>
            <CardDescription>
              {isClockedIn
                ? "Take a photo, upload one, or clock out manually."
                : "Take a selfie, upload one, or clock in manually."}
            </CardDescription>
          </div>
           <Badge variant={isClockedIn ? "destructive" : "default"} className={!isClockedIn ? "bg-green-600" : ""}>
                {isClockedIn ? <LogOut className="mr-2 h-4 w-4"/> : <LogIn className="mr-2 h-4 w-4"/>}
                {isClockedIn ? 'Clocked In' : 'Clocked Out'}
            </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-2xl font-bold">{format(currentTime, "HH:mm:ss")}</p>
            <p className="text-xs text-muted-foreground">
              {format(currentTime, "eeee, MMMM d, yyyy")}
            </p>
          </div>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
          <video
            ref={videoRef}
            className={`h-full w-full object-cover ${!isCameraOn || hasCameraPermission === false ? "hidden" : ""}`}
            autoPlay
            playsInline
            muted
            style={{ transform: isClockedIn === false ? 'scaleX(-1)' : 'none' }}
          />
          <canvas ref={canvasRef} className="hidden" />
          <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="image/*" />
          {isProcessing && (
             <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="mt-2 text-sm text-muted-foreground">Processing attendance...</p>
             </div>
          )}
          {hasCameraPermission === false && !isProcessing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Camera Access Required</AlertTitle>
                <AlertDescription>
                  Please allow camera access or upload a photo.
                </AlertDescription>
              </Alert>
            </div>
          )}
           {hasCameraPermission === null && !isProcessing && (
             <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="mt-2">Requesting camera...</p>
             </div>
           )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Button
              onClick={handleCapture}
              disabled={!isCameraOn || hasCameraPermission === false || isProcessing}
              variant="outline"
            >
              <Camera className="mr-2 h-4 w-4" />
              Capture Photo
            </Button>
            <Button
              onClick={handleUploadClick}
              disabled={isProcessing}
              variant="outline"
            >
              <Upload className="mr-2 h-4 w-4" />
              Upload Photo
            </Button>
             <Button
              onClick={handleManualClockInOut}
              disabled={isProcessing}
            >
              {isClockedIn ? 'Manual Clock Out' : 'Manual Clock In'}
            </Button>
        </div>
         <div className="flex justify-center">
            <Button
                onClick={startCamera}
                variant="link"
                disabled={isProcessing}
                className="text-xs h-auto p-0"
              >
                Restart Camera
            </Button>
         </div>
        {isClockedIn && clockInTime && (
          <div className="mt-4 flex items-center text-xs text-muted-foreground">
            <Clock className="mr-2 h-4 w-4" />
            <span>Clocked in {clockedInDuration} at {worksiteName}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
