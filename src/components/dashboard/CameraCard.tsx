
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
import { Camera, AlertTriangle, Clock, LogIn, LogOut, Loader2 } from "lucide-react";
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

  const { toast } = useToast();
  const isClockedIn = attendanceStatus === "Clocked In";

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setIsCameraOn(false);
      setStream(null);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }
  }, [stream]);

  const startCamera = useCallback(async () => {
    if (stream) {
      // a stream is already active
      return;
    }
    
    if (!("mediaDevices" in navigator && "getUserMedia" in navigator.mediaDevices)) {
      setHasCameraPermission(false);
      return;
    }
    
    // clock-in is selfie (user), clock-out is work photo (environment)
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
  }, [isClockedIn, toast, stream]);
  
  useEffect(() => {
    if (!isProcessing) {
      startCamera();
    } else {
      stopCamera();
    }
    // This cleanup function will be called when the component unmounts or before the effect runs again.
    return () => {
      stopCamera();
    };
  }, [isProcessing, startCamera, stopCamera]);


  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (context) {
        // Flip the image horizontally for front-facing camera (selfie)
        if (!isClockedIn) {
          context.translate(canvas.width, 0);
          context.scale(-1, 1);
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageDataUrl = canvas.toDataURL("image/webp");
        onPhotoTaken(imageDataUrl);
        stopCamera();
      }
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
                ? "Take a photo of your work to clock out."
                : "Take a selfie to clock in."}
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
            // Flip the video feed for selfie view to be more intuitive
            style={{ transform: !isClockedIn ? 'scaleX(-1)' : 'none' }}
          />
          <canvas ref={canvasRef} className="hidden" />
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
                  Please allow camera access in your browser settings.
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
        <div className="flex justify-center gap-4">
          <Button
            onClick={startCamera}
            variant="outline"
            disabled={isCameraOn || hasCameraPermission === false || isProcessing}
          >
            Retry Camera
          </Button>
          <Button
            onClick={handleCapture}
            disabled={!isCameraOn || hasCameraPermission === false || isProcessing}
          >
            <Camera className="mr-2 h-4 w-4" />
            Capture Photo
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
