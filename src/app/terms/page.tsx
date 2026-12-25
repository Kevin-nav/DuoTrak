import type { Metadata } from "next";
import { TextPage } from "@/components/text-page";

export const metadata: Metadata = { title: "Terms" };
export default function TermsPage() {
  return (
    <TextPage title="Terms">
      <section><h2>Be kind</h2><p>DuoTrak is for encouraging each other. Don&apos;t use it to harass anyone, and only add photos you&apos;re allowed to share.</p></section>
      <section><h2>What you add is yours</h2><p>You own your goals, words and photos. You let DuoTrak store them and show them to the people you share them with, so the app can work.</p></section>
      <section><h2>No guarantees</h2><p>This is a small project. It may break, change or stop, and reminders may arrive late or not at all, so don&apos;t rely on it for anything urgent such as medicine.</p></section>
      <section><h2>Plans are suggestions</h2><p>Plans written by the planning help can be wrong. They aren&apos;t medical, legal or money advice.</p></section>
      <section><h2>Ending things</h2><p>You can leave at any time. An account that is used to hurt others can be closed.</p></section>
    </TextPage>
  );
}
