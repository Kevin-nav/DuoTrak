"use client";
import { useState } from "react";
import { ActionButton, Back, ConfirmButton, Loading, Screen } from "@/components/ui";
import { useNotes, useRemoveNote, useSaveNote } from "@/lib/data";
import { toast } from "@/lib/toast";

type Notes = NonNullable<ReturnType<typeof useNotes>>;
type Note = Notes["own"][number];
const when = (at: number) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" }).format(at);
/** Older entries were written in a rich editor. Show the words and leave the saved text alone. */
const plain = (text: string) => text.replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();

export default function NotesPage() {
  const notes = useNotes();
  const save = useSaveNote();
  const [text, setText] = useState("");
  if (!notes) return <Loading />;
  return (
    <Screen><Back href="/you">You</Back>
      <header><h1>Private notes</h1><p className="quiet mt-1">Only you can see these.</p></header>
      <div className="stack"><textarea className="field" rows={3} maxLength={5000} aria-label="New note" placeholder="How did today go?" value={text} onChange={(event) => setText(event.target.value)} /><ActionButton className="btn btn-main" busy="Saving..." disabled={!text.trim()} run={() => save({ text })} onDone={() => { setText(""); toast("Saved"); }}>Save note</ActionButton></div>
      <div className="stack">{notes.own.map((note) => <NoteCard key={note.id} note={note} editable />)}{!notes.own.length && <p className="quiet text-center">Nothing here yet.</p>}</div>
      {notes.shared.length > 0 && <details><summary className="line"><span>Shared journal from before</span><span>{notes.shared.length}</span></summary><p className="quiet py-2">Your partner can see these too.</p><div className="stack">{notes.shared.map((note) => <NoteCard key={note.id} note={note} />)}</div></details>}
    </Screen>
  );
}
function NoteCard({ note, editable }: { note: Note; editable?: boolean }) {
  const save = useSaveNote();
  const remove = useRemoveNote();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  return (
    <article className="card stack p-4"><p className="quiet">{when(note.at)}</p>
      {editing ? <><textarea className="field" rows={5} maxLength={5000} aria-label="Change note" autoFocus value={text} onChange={(event) => setText(event.target.value)} /><div className="grid grid-cols-2 gap-2"><button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button><ActionButton className="btn btn-dark" disabled={!text.trim()} run={() => save({ noteId: note.id, text })} onDone={() => setEditing(false)}>Save</ActionButton></div></>
        : <>{note.title && <b>{note.title}</b>}<p className="whitespace-pre-wrap break-words">{plain(note.body)}</p>{editable && <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-small" onClick={() => { setText(plain(note.body)); setEditing(true); }}>Change</button><ConfirmButton className="btn btn-small" ask={<b>Remove this note?</b>} yes="Remove" run={() => remove({ noteId: note.id })}>Remove</ConfirmButton></div>}</>}
    </article>
  );
}
