import type { Metadata } from "next";
import { TextPage } from "@/components/text-page";

export const metadata: Metadata = { title: "Help" };
const QUESTIONS = [
  ["Can I use it alone?", "Yes. Everything works without a partner."],
  ["How do I invite someone?", "Open a goal and tap \"Invite someone to this\". You can use your own photo and words. They open the link, say yes, and you confirm it's them."],
  ["Who can see my goals?", "Goals marked \"just you\" are never shown to your partner. They only see goals you chose to share, with their ticks and photos."],
  ["What is the small version?", "A tiny version of your goal for bad days, like two pages instead of a chapter. It counts fully."],
  ["I missed a day. What now?", "The next day we ask what to do with it: do it today, count the small version, or let it go."],
  ["How do I get reminders on an iPhone?", "Open DuoTrak in Safari, tap Share, then Add to Home Screen. Open it from there and turn on Reminders under your picture on Today."],
  ["Does it work without internet?", "You can keep ticking today's goals. They're sent when you're back online."],
  ["How do I leave a partner, or delete my account?", "Tap your picture on Today. Both are there."],
];
export default function HelpPage() {
  return <TextPage title="Help">{QUESTIONS.map(([question, answer]) => <section key={question}><h2>{question}</h2><p>{answer}</p></section>)}<p className="note">Stuck on something else? Ask the person who invited you to DuoTrak.</p></TextPage>;
}
