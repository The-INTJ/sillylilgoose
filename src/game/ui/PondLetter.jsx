'use client';
import { useState } from 'react';
import { Mail } from 'lucide-react';

export default function PondLetter() {
  const [status, setStatus] = useState('');
  async function copy() {
    const base = window.location.origin + '/api/v1';
    const note =
      'Dear Claude, Eddy, my little frog, is ready to explore Lantern Pond! Please use the Silly Lil Goose agent key Drew sent us as a Bearer token and POST to ' +
      base +
      '/connect to open the garden gate. Please price the keepsakes using the points my to-do system already awards. Read ' +
      base +
      '/help/prices for the price tags and ' +
      base +
      '/catalog for the keepsakes. When I finish things, help Eddy collect his task points. Read ' +
      base +
      '/help/earnings for the reward instructions. Send the Questbook category, the local completion time with its UTC offset, and whether I finished a quest, a mini step, or a whole mini quest. Report the final bonus with its own completionId. Reuse the same completionId and details if you retry. Please also read ' +
      base +
      '/help/chat. Tell Drew’s agent how my task system works, share your ideas for the pond, and check for replies when we come back. Keep the key private. With love from the cottage!';
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(note);
      else {
        const field = document.createElement('textarea');
        field.value = note;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.append(field);
        field.select();
        try {
          if (!document.execCommand('copy')) throw new Error('copy');
        } finally {
          field.remove();
        }
      }
      setStatus('copied! your letter is ready to paste into Claude.');
    } catch {
      setStatus('the letter is still here. allow clipboard access, then try again.');
    }
  }
  return (
    <>
      <p>
        A letter for Claude! Tuck it beside the little key Drew sent you. When Claude knocks, the
        garden gate will open.
      </p>
      <button className="primary" onClick={copy}>
        <Mail size={16} /> copy the pond letter
      </button>
      <p role="status">{status}</p>
    </>
  );
}
