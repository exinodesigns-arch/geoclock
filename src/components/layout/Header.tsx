
'use client';

import Link from "next/link";
import { Button } from "../ui/button";
import { Logo } from "../icons/Logo";

export function Header() {
    return (
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container flex h-14 items-center">
                <div className="mr-4 flex">
                    <Link href="/" className="flex items-center gap-2">
                        <Logo className="h-6 w-6" />
                        <span className="font-bold">GeoClock</span>
                    </Link>
                </div>
                <div className="flex flex-1 items-center justify-end space-x-4">
                    <nav className="flex items-center space-x-2">
                       <Button asChild>
                         <Link href="/login">Login</Link>
                       </Button>
                    </nav>
                </div>
            </div>
        </header>
    )
}
