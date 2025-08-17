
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
import { Camera, AlertTriangle, Clock, LogIn, LogOut, Loader2, Video } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "../ui/badge";
import { format, formatDistanceToNow } from "date-fns";

type CameraCardProps = {
  attendanceStatus: "Clocked In" | "Clocked Out";
  clockInTime: number | null;
  onPhotoTaken: (imageDataUrl: string) => void;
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
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isVideoReady, setIsVideoReady] = useState(false);

  const { toast } = useToast();
  const isClockedIn = attendanceStatus === "Clocked In";

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = useCallback(() => {
    console.log("Stopping camera...");
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      console.log("All tracks stopped.");
    }
    setIsCameraOn(false);
    setStream(null);
    setIsVideoReady(false);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stream]);
  
  // Request camera permission on mount
  useEffect(() => {
    const getCameraPermission = async () => {
      console.log("Checking for camera permissions on component mount...");
      if (!("mediaDevices" in navigator && "getUserMedia" in navigator.mediaDevices)) {
        console.error("Camera API not supported in this browser.");
        setHasCameraPermission(false);
        return;
      }
      try {
        // Just request, don't use the stream yet
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
        // Stop the tracks immediately, we just wanted to confirm permission
        tempStream.getTracks().forEach(track => track.stop());
        console.log("Initial camera permission check successful.");
        setHasCameraPermission(true);
      } catch (error) {
        console.error("Initial camera permission check failed:", error);
        setHasCameraPermission(false);
      }
    };
    getCameraPermission();
  }, []);

  // Cleanup effect
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);
  
  const startCamera = async () => {
    console.log("Start Camera button clicked.");
    if (isProcessing) {
        console.log("Processing, camera start aborted.");
        return;
    }
    // ensure any existing streams are stopped
    stopCamera();

    const facingMode = isClockedIn ? "environment" : "user";
    console.log(`Attempting to get camera with facingMode: ${facingMode}`);
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
      });
      console.log("Camera permission granted and stream obtained:", newStream);
      setHasCameraPermission(true);
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        console.log("Stream attached to video element.");
      }
      setIsCameraOn(true);
    } catch (error) {
      console.error("Camera start error:", error);
      setHasCameraPermission(false);
      toast({
        variant: "destructive",
        title: "Camera Access Denied",
        description: `Please enable camera permissions to use the camera.`,
      });
    }
  };


  const handleCapture = () => {
    console.log("Capture photo button clicked.");
    if (videoRef.current && canvasRef.current && isCameraOn && stream) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      console.log(`Canvas created with dimensions: ${canvas.width}x${canvas.height}`);
      if (context) {
        // Flip the image horizontally for selfie mode
        if (isClockedIn === false) { 
          console.log("Applying selfie mirror effect to canvas.");
          context.translate(video.videoWidth, 0);
          context.scale(-1, 1);
        }
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        const imageDataUrl = canvas.toDataURL("image/webp");
        console.log("Photo captured as data URL.");
        onPhotoTaken(imageDataUrl);
        stopCamera();
      }
    } else {
        console.error("Cannot capture: camera not ready or stream not available.");
        toast({
            variant: "destructive",
            title: "Camera Not Ready",
            description: "Please start the camera before capturing a photo.",
        });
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
              A selfie is required to mark attendance.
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
            className={`h-full w-full object-cover ${!isCameraOn ? "hidden" : ""}`}
            autoPlay
            playsInline
            muted
            onCanPlay={() => {
                console.log("Video element is ready to play.");
                setIsVideoReady(true)
            }}
            // Apply mirroring for selfie mode
            style={{ transform: isClockedIn === false ? 'scaleX(-1)' : 'none' }}
          />
          <canvas ref={canvasRef} className="hidden" />
          
          {!isCameraOn && !isProcessing && (
             <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80">
                {hasCameraPermission === null && <Loader2 className="h-8 w-8 animate-spin text-primary" />}
                {hasCameraPermission === false ? (
                    <Alert variant="destructive" className="m-4">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Camera Access Required</AlertTitle>
                        <AlertDescription>
                          Please allow camera access in your browser settings to mark attendance.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <Button onClick={startCamera} disabled={hasCameraPermission === false}>
                        <Video className="mr-2 h-4 w-4" />
                        Start Camera
                    </Button>
                )}
             </div>
          )}

          {isCameraOn && !isVideoReady && !isProcessing && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="mt-2 text-sm text-muted-foreground">Initializing camera...</p>
              </div>
          )}

          {isProcessing && (
             <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="mt-2 text-sm text-muted-foreground">Processing attendance...</p>
             </div>
          )}
        </div>
        
        <Button
          onClick={handleCapture}
          disabled={!isCameraOn || !isVideoReady || isProcessing}
          className="w-full"
        >
          <Camera className="mr-2 h-4 w-4" />
          Capture Photo
        </Button>
            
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
