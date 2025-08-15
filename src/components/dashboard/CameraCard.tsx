
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, AlertTriangle, Clock, LogIn, LogOut } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "../ui/badge";
import { formatDistanceToNow, format } from "date-fns";

type CameraCardProps = {
  attendanceStatus: "Clocked In" | "Clocked Out";
  clockInTime: number | null;
  onClockIn: (imageDataUrl: string) => void;
  onClockOut: (imageDataUrl: string) => void;
  isInsideGeofence: boolean;
};

export function CameraCard({
  attendanceStatus,
  clockInTime,
  onClockIn,
  onClockOut,
  isInsideGeofence,
}: CameraCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  const { toast } = useToast();
  const isClockedIn = attendanceStatus === "Clocked In";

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
    stopCamera(); 
    if (!("mediaDevices" in navigator && "getUserMedia" in navigator.mediaDevices)) {
      setHasCameraPermission(false);
      return;
    }
    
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
  }, [isClockedIn, stopCamera, toast]);


  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  
  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClockedIn]);

  const handleCapture = useCallback(() => {
    if (!isInsideGeofence) {
        toast({
            variant: "destructive",
            title: "Outside Worksite",
            description: `You must be inside the worksite to ${isClockedIn ? 'clock out' : 'clock in'}.`,
        });
        return;
    }
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (context) {
        if(isClockedIn) {
             // Don't flip for back camera
        } else {
             // Flip for selfie
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageDataUrl = canvas.toDataURL("image/webp");
        
        if (isClockedIn) {
          onClockOut(imageDataUrl);
        } else {
          onClockIn(imageDataUrl);
        }
        stopCamera();
      }
    }
  }, [isClockedIn, onClockIn, onClockOut, stopCamera, isInsideGeofence, toast]);

  const clockedInDuration = clockInTime
    ? formatDistanceToNow(new Date(clockInTime), { addSuffix: true })
    : "";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
            <div>
                <CardTitle>{isClockedIn ? "Clock Out" : "Clock In"}</CardTitle>
                <CardDescription>
                {isClockedIn
                    ? "Take a photo of your work to clock out."
                    : "Take a selfie to clock in."}
                </CardDescription>
            </div>
            <Badge variant={isClockedIn ? "default" : "destructive"} className={isClockedIn ? "bg-green-600" : ""}>
                 {isClockedIn ? <LogIn className="mr-2 h-4 w-4"/> : <LogOut className="mr-2 h-4 w-4"/>}
                {attendanceStatus}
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
            style={{ transform: isClockedIn ? 'none' : 'scaleX(-1)' }}
          />
          <canvas ref={canvasRef} className="hidden" />
          {hasCameraPermission === false && (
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
        </div>
        <div className="flex justify-center gap-4">
            <Button
              onClick={handleCapture}
              disabled={!isCameraOn || hasCameraPermission === false}
            >
              <Camera className="mr-2 h-4 w-4" />
              {isClockedIn ? "Clock Out" : "Clock In"}
            </Button>
        </div>
        {isClockedIn && clockInTime && (
          <div className="mt-4 flex items-center text-xs text-muted-foreground">
            <Clock className="mr-2 h-4 w-4" />
            <span>Clocked in {clockedInDuration}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
