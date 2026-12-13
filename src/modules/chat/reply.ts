import { chatTextLength } from './model';

type Target = { id: string | number; nickname: string };

// Demo lines only exist in the current tab. The API accepts real message IDs only.
export function chatReply(text: string, target?: Target) {
  const prefix = typeof target?.id === 'string' ? `@${target.nickname} ` : '';
  return {
    limit: chatTextLength - prefix.length,
    content: {
      text: prefix + text.trim(),
      replyTo: typeof target?.id === 'number' ? target.id : undefined,
    },
  };
}
