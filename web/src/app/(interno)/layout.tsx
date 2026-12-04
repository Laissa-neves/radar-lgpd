import { DemoUser } from "@/components/demo-user";

export default function InternalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DemoUser />
      {children}
    </>
  );
}
