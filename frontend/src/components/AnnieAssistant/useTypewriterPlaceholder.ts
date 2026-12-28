'use client';

import { useEffect, useState } from 'react';

/**
 * Animates a list of example prompts typing left-to-right, pausing,
 * deleting right-to-left, and cycling to the next prompt.
 * Automatically resets when the prompt list (e.g. language) changes and pauses when inactive.
 */
export function useTypewriterPlaceholder(
  prompts: readonly string[],
  active: boolean,
): string {
  const [promptIdx, setPromptIdx] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const promptsKey = prompts.join('\u0000');

  useEffect(() => {
    setPromptIdx(0);
    setCharCount(0);
    setIsDeleting(false);
  }, [promptsKey]);

  useEffect(() => {
    if (!active || prompts.length === 0) return;

    const currentPrompt = prompts[promptIdx % prompts.length] || '';
    let delay = isDeleting ? 28 : 54;

    if (!isDeleting && charCount >= currentPrompt.length) {
      delay = 1750;
    } else if (isDeleting && charCount <= 0) {
      delay = 360;
    }

    const timer = setTimeout(() => {
      if (!isDeleting) {
        if (charCount < currentPrompt.length) {
          setCharCount((c) => c + 1);
        } else {
          setIsDeleting(true);
        }
      } else if (charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setIsDeleting(false);
        setPromptIdx((idx) => (idx + 1) % prompts.length);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [active, prompts, promptsKey, promptIdx, charCount, isDeleting]);

  if (!active || prompts.length === 0) return '';
  const currentPrompt = prompts[promptIdx % prompts.length] || '';
  return currentPrompt.slice(0, charCount);
}
