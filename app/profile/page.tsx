import { HostHeader } from "@/components/HostHeader";
import { requireHost } from "@/lib/auth/roles";
import { readProfile } from "@/lib/avatar/profile";
import ProfileForm from "./ProfileForm";

export default async function ProfilePage() {
  const user = await requireHost();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <HostHeader user={user} current="profile" />
      <div className="rounded-2xl bg-white p-6 text-ink">
        <h1 className="mb-4 font-display text-2xl font-black">Your profile</h1>
        <ProfileForm initial={readProfile(user)} />
      </div>
    </main>
  );
}
