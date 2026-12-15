import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 font-display text-2xl">Host sign in</h1>
      <LoginForm
        initialError={error === "link" ? "That sign-in link expired. Enter your email to get a new one." : undefined}
      />
    </main>
  );
}
