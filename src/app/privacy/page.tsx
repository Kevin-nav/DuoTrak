import type { Metadata } from "next";
import { TextPage } from "@/components/text-page";

export const metadata: Metadata = { title: "Privacy" };
export default function PrivacyPage() {
  return (
    <TextPage title="What we keep, and why">
      <p>DuoTrak is a small app made for friends. There are no ads, and nothing is sold.</p>
      <section><h2>What we keep</h2><p>Your name and email from Google, your timezone, your goals and ticks, and any notes, messages and photos you add. If you turn on reminders, we keep the address your phone gives us for sending them.</p></section>
      <section><h2>What your partner sees</h2><p>Your name, the goals you share with them, when you ticked those goals, photos you add to them, and your messages. Before you become partners, you also see each other&apos;s name, and the person who made the invite sees the other person&apos;s email to be sure who it is. Goals that are &ldquo;just you&rdquo; and private notes are never shown.</p></section>
      <section><h2>Invites</h2><p>Anyone with an invite link can see its photo, its words, your first name and that goal. Links work once and stop after 14 days. If you cancel one, its photo is deleted from DuoTrak, but we can&apos;t take back pictures people already saved.</p></section>
      <section><h2>Photos</h2><p>We remove hidden details such as location before a photo leaves your phone. Check-in photos are deleted after 90 days.</p></section>
      <section><h2>Planning help</h2><p>Only if you use &ldquo;Help me plan it&rdquo; or &ldquo;Plan next week&rdquo;, what you typed about that goal is sent to Google&apos;s Gemini to write the plan. Please leave out anything private. Your name and email are not sent.</p></section>
      <section><h2>Who runs the parts</h2><p>Google handles sign-in and planning, and Convex stores the data. We may count a few events, such as a goal being saved, without names, emails or what the goal says.</p></section>
      <section><h2>Leaving</h2><p>You can delete your account from your picture on Today. That removes your goals, ticks, notes, messages and photos for good.</p></section>
    </TextPage>
  );
}
