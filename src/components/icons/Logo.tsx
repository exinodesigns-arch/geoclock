import Image from "next/image";

type LogoProps = {
  className?: string;
};

export function Logo({ className }: LogoProps) {
  return (
    <div className={className}>
      <Image
        src="/logo.png"
        alt="Logo"
        width={64}
        height={64}
        className="h-full w-full object-contain"
        priority
      />
    </div>
  );
}
