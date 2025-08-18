
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Briefcase, BarChart, Camera } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  const features = [
    {
      icon: <CheckCircle2 className="h-8 w-8 text-primary" />,
      title: "Geofenced Attendance",
      description: "Ensure laborers are on-site with accurate, location-based clock-ins.",
    },
    {
      icon: <Briefcase className="h-8 w-8 text-primary" />,
      title: "Automated Payroll",
      description: "Generate payment reports instantly with manual adjustments for half-days.",
    },
    {
      icon: <BarChart className="h-8 w-8 text-primary" />,
      title: "Detailed Logs & Reports",
      description: "Access comprehensive attendance logs with photo verification for every entry.",
    },
    {
      icon: <Camera className="h-8 w-8 text-primary" />,
      title: "Visual Project Gallery",
      description: "Track project progress with a timeline of photos from the site.",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-grow">
        {/* Hero Section */}
        <section className="relative py-20 text-center sm:py-32">
          <div
            className="absolute inset-0 bg-grid-slate-900/[0.04] bg-[10px_10px] [mask-image:linear-gradient(to_bottom,white,transparent)] dark:bg-grid-slate-400/[0.05]"
            style={{
              backgroundSize: "2rem 2rem",
            }}
          ></div>
          <div className="container relative z-10 mx-auto px-4">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl font-headline">
              Smart Attendance for Modern Construction
            </h1>
            <p className="mt-6 max-w-2xl mx-auto text-lg text-muted-foreground">
              GeoClock simplifies labor management with geofencing, photo verification, and automated payroll. Focus on building, we'll handle the rest.
            </p>
            <div className="mt-8 flex justify-center gap-4">
              <Button asChild size="lg">
                <Link href="/login">Get Started</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="#features">Learn More</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 bg-muted/50 sm:py-32">
          <div className="container mx-auto px-4">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl font-headline">
                Everything You Need, All in One Place
              </h2>
              <p className="mt-4 max-w-2xl mx-auto text-lg text-muted-foreground">
                From clock-in to payroll, our features are designed to save you time and prevent errors.
              </p>
            </div>
            <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <Card key={feature.title}>
                  <CardHeader className="items-center">
                    {feature.icon}
                  </CardHeader>
                  <CardContent className="text-center">
                    <CardTitle className="text-xl font-semibold mb-2">{feature.title}</CardTitle>
                    <p className="text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Call to Action Section */}
        <section className="py-20 sm:py-32">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl font-headline">
              Ready to Streamline Your Projects?
            </h2>
            <p className="mt-4 max-w-xl mx-auto text-lg text-muted-foreground">
              Join today and take control of your worksite management.
            </p>
            <div className="mt-8">
              <Button asChild size="lg">
                <Link href="/login">Sign Up / Login</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-6 border-t bg-muted/50">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} GeoClock. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
