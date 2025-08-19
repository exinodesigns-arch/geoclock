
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
import { Camera, AlertTriangle, Clock, Play, Square, Loader2, Video, Power, PowerOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "../ui/badge";
import { format, formatDistanceToNow } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";

type ActionCardProps = {
  attendanceStatus: "Clocked In" | "Clocked Out";
  clockInTime: number | null;
  onConfirm: (imageDataUrl: string) => void;
  isProcessing: boolean;
  worksiteName: string;
};

export function ActionCard({
  attendanceStatus,
  clockInTime,
  onConfirm,
  isProcessing,
  worksiteName,
}: ActionCardProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const isClockedIn = attendanceStatus === "Clocked In";
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const clockedInDuration = clockInTime
    ? formatDistanceToNow(new Date(clockInTime), { addSuffix: true })
    : "";

  const handleActionClick = () => {
    setIsCameraOpen(true);
  };
  
  const handlePhotoTaken = (imageDataUrl: string) => {
    onConfirm(imageDataUrl);
    setIsCameraOpen(false);
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{isClockedIn ? `On Duty at ${worksiteName}` : 'Off Duty'}</CardTitle>
              <CardDescription>
                {isClockedIn ? 'Click "Stop Work" to clock out.' : 'Click "Start Work" to clock in.'}
              </CardDescription>
            </div>
            <Badge variant={isClockedIn ? "default" : "secondary"} className={isClockedIn ? "bg-green-600" : ""}>
                {isClockedIn ? <Power className="mr-2 h-4 w-4"/> : <PowerOff className="mr-2 h-4 w-4"/>}
                {isClockedIn ? 'On Duty' : 'Off Duty'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-md border bg-muted p-4">
            <div className="space-y-1">
              <p className="text-2xl font-bold">{format(currentTime, "HH:mm:ss")}</p>
              <p className="text-xs text-muted-foreground">
                {format(currentTime, "eeee, MMMM d, yyyy")}
              </p>
            </div>
            <Button
              onClick={handleActionClick}
              disabled={isProcessing}
              size="lg"
              variant={isClockedIn ? 'destructive' : 'default'}
              className={!isClockedIn ? 'bg-green-600 hover:bg-green-700' : ''}
            >
              {isProcessing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : isClockedIn ? (
                <Square className="mr-2 h-4 w-4" />
              ) : (
                <Play className="mr-2 h-4 w-4" />
              )}
              {isProcessing ? 'Processing...' : (isClockedIn ? 'Stop Work' : 'Start Work')}
            </Button>
          </div>
          
          {isClockedIn && clockInTime && (
            <div className="mt-4 flex items-center text-xs text-muted-foreground">
              <Clock className="mr-2 h-4 w-4" />
              <span>Started work {clockedInDuration}</span>
            </div>
          )}
        </CardContent>
      </Card>
      
      <CameraDialog 
        isOpen={isCameraOpen}
        onOpenChange={setIsCameraOpen}
        onPhotoTaken={handlePhotoTaken}
        isClockedIn={isClockedIn}
      />
    </>
  );
}


type CameraDialogProps = {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onPhotoTaken: (imageDataUrl: string) => void;
    isClockedIn: boolean;
};

function CameraDialog({ isOpen, onOpenChange, onPhotoTaken, isClockedIn }: CameraDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const { toast } = useToast();

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (videoRef.current) {
        videoRef.current.srcObject = null;
    }
    setStream(null);
    setIsVideoReady(false);
  }, [stream]);

  // Cleanup effect
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);


  const startCamera = useCallback(async () => {
    setIsStartingCamera(true);
    // facingMode: 'user' for clock-in selfie, 'environment' for clock-out site photo.
    const facingMode = !isClockedIn ? "user" : "environment"; 
    try {
        const newStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode } });
        setHasCameraPermission(true);
        setStream(newStream);
        if (videoRef.current) {
            videoRef.current.srcObject = newStream;
        }
    } catch (error) {
        console.error("Camera start error:", error);
        setHasCameraPermission(false);
        toast({ variant: "destructive", title: "Camera Access Denied", description: "Please enable camera permissions to use this feature." });
        onOpenChange(false); // Close dialog on error
    } finally {
        setIsStartingCamera(false);
    }
  }, [isClockedIn, toast, onOpenChange]);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [isOpen, startCamera, stopCamera]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current && stream) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (context) {
        if (!isClockedIn) { // Flip selfie horizontally
          context.translate(video.videoWidth, 0);
          context.scale(-1, 1);
        }
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        onPhotoTaken(canvas.toDataURL("image/webp"));
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isClockedIn ? "Clock Out: Capture Work Site" : "Clock In: Capture Selfie"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
            <video
              ref={videoRef}
              className={`h-full w-full object-cover ${!stream || !isVideoReady ? "hidden" : ""}`}
              autoPlay
              playsInline
              muted
              onCanPlay={() => setIsVideoReady(true)}
              style={{ transform: !isClockedIn ? 'scaleX(-1)' : 'none' }}
            />
            <canvas ref={canvasRef} className="hidden" />

            {(isStartingCamera || (!isVideoReady && stream)) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="mt-2 text-sm text-muted-foreground">Starting camera...</p>
                </div>
            )}
             {hasCameraPermission === false && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80">
                     <Alert variant="destructive" className="m-4">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Camera Access Denied</AlertTitle>
                        <AlertDescription>
                          Please allow camera access in browser settings.
                        </AlertDescription>
                    </Alert>
                </div>
             )}
          </div>
          <Button
            onClick={handleCapture}
            disabled={!isVideoReady || isStartingCamera}
            className="w-full"
          >
            <Camera className="mr-2 h-4 w-4" />
            Capture Photo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
