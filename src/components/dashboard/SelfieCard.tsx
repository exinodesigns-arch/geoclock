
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
import { Camera, CheckCircle, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

type SelfieCardProps = {
  onSelfieTaken: (imageDataUrl: string) => void;
  selfie: string | null;
};

export function SelfieCard({ onSelfieTaken, selfie }: SelfieCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<
    boolean | null
  >(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const getCameraPermission = async () => {
      if (!("mediaDevices" in navigator && "getUserMedia" in navigator.mediaDevices)) {
        setHasCameraPermission(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        setHasCameraPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsCameraOn(true);
      } catch (error) {
        setHasCameraPermission(false);
        toast({
          variant: "destructive",
          title: "Camera Access Denied",
          description: "Please enable camera permissions to take a selfie.",
        });
      }
    };

    getCameraPermission();

    return () => {
      // Turn off the camera when the component unmounts
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [toast]);

  const handleCapture = useCallback(() => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageDataUrl = canvas.toDataURL("image/webp");
        onSelfieTaken(imageDataUrl);
        setIsCameraOn(false); // Turn off camera view after capture
        // Stop camera tracks
        const stream = video.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    }
  }, [onSelfieTaken]);

  const handleRetake = () => {
    onSelfieTaken("");
    setIsCameraOn(true);
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ video: true })
        .then(stream => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(err => {
          console.error("Error re-accessing camera:", err);
        });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verification Selfie</CardTitle>
        <CardDescription>
          Take a photo to verify your identity for clocking in.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
          {selfie ? (
            <Image
              src={selfie}
              alt="Your selfie"
              layout="fill"
              objectFit="cover"
              data-ai-hint="person selfie"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                className={`h-full w-full object-cover ${!isCameraOn || hasCameraPermission === false ? "hidden" : ""}`}
                autoPlay
                playsInline
                muted
              />
              <canvas ref={canvasRef} className="hidden" />
              {hasCameraPermission === false && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Camera Access Required</AlertTitle>
                    <AlertDescription>
                      Please allow camera access to take a selfie. Check your
                      browser settings.
                    </AlertDescription>
                  </Alert>
                </div>
              )}
            </>
          )}
        </div>
        <div className="flex justify-center gap-4">
          {selfie ? (
            <>
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">Selfie Captured</span>
              </div>
              <Button variant="outline" onClick={handleRetake}>
                Retake
              </Button>
            </>
          ) : (
            <Button
              onClick={handleCapture}
              disabled={!isCameraOn || hasCameraPermission === false}
            >
              <Camera className="mr-2 h-4 w-4" />
              Take Photo
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
