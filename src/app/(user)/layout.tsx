import { Suspense } from "react";
import { TopNav } from "@/components/interactive";
import { currentUser } from "@/lib/users";

async function Nav() {
  const user = await currentUser();
  return <TopNav user={{ name: user.name, image: user.profile_image_url, admin: user.admin, actingAs: user.actingAs }} />;
}

export default function UserLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={<div className="h-16 bg-card" />}>
        <Nav />
      </Suspense>
      <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 pt-10 pb-20">{children}</main>
    </>
  );
}
