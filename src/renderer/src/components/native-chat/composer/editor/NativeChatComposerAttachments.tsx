import { NativeChatImageAttachmentPreview } from '../../attachments/chips/NativeChatImageAttachmentPreview'
import type { NativeChatComposerFieldProps } from '../../native-chat-composer-field-props'

export function NativeChatComposerAttachments({
  imageAttachments,
  attachmentEnvironmentId,
  terminalHost,
  draftScopeKey,
  numberImages,
  onRemoveImageAttachment
}: Pick<
  NativeChatComposerFieldProps,
  | 'imageAttachments'
  | 'attachmentEnvironmentId'
  | 'terminalHost'
  | 'draftScopeKey'
  | 'numberImages'
  | 'onRemoveImageAttachment'
>): React.JSX.Element | null {
  if (imageAttachments.length === 0) {
    return null
  }
  return (
    <div
      data-native-chat-composer-attachments=""
      className="mb-2 flex w-full flex-wrap gap-2 px-1 pt-1.5"
    >
      {imageAttachments.map((attachment, index) => (
        <NativeChatImageAttachmentPreview
          key={attachment.id}
          attachment={attachment}
          hostEnvironmentId={attachmentEnvironmentId}
          terminalHost={terminalHost}
          notesScopeKey={draftScopeKey}
          number={numberImages ? index + 1 : undefined}
          onRemove={onRemoveImageAttachment}
        />
      ))}
    </div>
  )
}
