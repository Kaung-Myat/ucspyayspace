import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getResendApiKey, getRootDomain } from "@/lib/env";
import {
  DAILY_OUTBOUND_LIMIT,
  getStudentMailboxes,
  getUserDailySentCount,
  getUserMailMessages,
} from "@/lib/mail";
import { StudentMailClient } from "@/components/student-mail-client";

export const dynamic = "force-dynamic";

export default async function StudentMailPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/dashboard/mail");
  }

  const rootDomain = await getRootDomain();
  const [mailboxes, { messages, migrationNeeded }, sentToday, resendKey] =
    await Promise.all([
      getStudentMailboxes(session.user.id, rootDomain),
      getUserMailMessages(session.user.id),
      getUserDailySentCount(session.user.id),
      getResendApiKey(),
    ]);

  return (
    <StudentMailClient
      initialMessages={messages}
      mailboxes={mailboxes}
      initialSentToday={sentToday}
      dailyLimit={DAILY_OUTBOUND_LIMIT}
      resendConfigured={Boolean(resendKey)}
      migrationNeeded={migrationNeeded}
    />
  );
}
