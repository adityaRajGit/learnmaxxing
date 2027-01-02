import { HostHeader } from "@/components/HostHeader";
import { SplitPage } from "@/components/ui/SplitPage";
import { requireHost } from "@/lib/auth/roles";
import { readProfile } from "@/lib/avatar/profile";
import ProfileForm from "./ProfileForm";

export default async function ProfilePage() {
  const user = await requireHost();
  return (
    <SplitPage header={<HostHeader user={user} current="profile" />} title="Your profile" intro={<p>This is how other players see you in a game.</p>}>
      <ProfileForm initial={readProfile(user)} />
    </SplitPage>
  );
}
