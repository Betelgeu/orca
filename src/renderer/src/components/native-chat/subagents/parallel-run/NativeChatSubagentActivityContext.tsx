import { createContext, useContext, type ReactNode } from 'react'
import type { NativeChatSubagentRow } from '../../../../../../shared/native-chat/transcript/native-chat-transcript-projection'

const EMPTY_SUBAGENT_ROWS: ReadonlyMap<string, readonly NativeChatSubagentRow[]> = new Map()

/** Carries live per-subagent transcript rows down to parallel run cards without widening row props. */
export const NativeChatSubagentActivityContext =
  createContext<ReadonlyMap<string, readonly NativeChatSubagentRow[]>>(EMPTY_SUBAGENT_ROWS)

export function NativeChatSubagentActivityProvider({
  subagentRows,
  children
}: {
  subagentRows: ReadonlyMap<string, readonly NativeChatSubagentRow[]>
  children: ReactNode
}): React.JSX.Element {
  return (
    <NativeChatSubagentActivityContext.Provider value={subagentRows}>
      {children}
    </NativeChatSubagentActivityContext.Provider>
  )
}

export function useNativeChatSubagentActivityRows(): ReadonlyMap<
  string,
  readonly NativeChatSubagentRow[]
> {
  return useContext(NativeChatSubagentActivityContext)
}
