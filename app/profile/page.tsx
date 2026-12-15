import { requireHost } from "@/lib/auth/roles";
import { readProfile } from "@/lib/avatar/profile";
import ProfileForm from "./ProfileForm";

export default async function ProfilePage() {
  const user = await requireHost();
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="mb-4 font-display text-2xl">Your profile</h1>
      <ProfileForm initial={readProfile(user)} />
    </main>
  );
}
