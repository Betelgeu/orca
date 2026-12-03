export type ProtobufFieldValue = number | Uint8Array
export type ProtobufFieldMap = Map<number, ProtobufFieldValue[]>

export type DecodedAgyContextCategory = {
  key: string
  label: string
  tokens: number
  children: { label: string; tokens: number }[]
}

export type DecodedAgyGeneration = {
  index: number
  executionId: string
  requestId: string
  error: string
  stepIndices: number[]
  modelName: string
  modelEnum: number | null
  executionModelEnum: number | null
  role: 'planner' | 'execution' | ''
  inputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  outputTokens: number
  thinkingTokens: number
  responseTokens: number
  providerInputTokens: number | null
  retries: number
  ttftMs: number | null
  streamingMs: number | null
  context: {
    usedTokens: number
    maxTokens: number
    categories: DecodedAgyContextCategory[]
  } | null
}

const KNOWN_MODEL_ENUMS = new Map<number, string>([
  [342, 'GPT-OSS 120B (Medium)'],
  [1016, 'Gemini 3.1 Pro (High)'],
  [1026, 'Claude Opus 4.6 (Thinking)'],
  [1035, 'Claude Sonnet 4.6 (Thinking)'],
  [1071, 'Gemini 3.6 Flash (High)'],
  [1132, 'Gemini 3.5 Flash (High)'],
  [1298, 'Gemini 3.7 Flash'],
  [1318, 'Gemini 3.8 Flash'],
  [1319, 'Gemini 3.8 Flash (Medium)'],
  [1320, 'Gemini 3.8 Flash'],
  [1401, 'Claude Opus 5.5 (Medium)'],
  [1402, 'Claude Opus 5.5 (High)'],
  [1417, 'Gemini 4 Argon (High)'],
  [1418, 'Gemini 4 Argon (Medium)'],
  [1419, 'Gemini 4 Argon (Low)'],
  [1427, 'Gemini 4 Carbon (High)'],
  [1437, 'Gemini 4 Carbon (Medium)'],
  [1525, 'Gemini 4 Hydrogen (High)'],
  [1526, 'Gemini 4 Hydrogen (Medium)'],
  [1528, 'Gemini 4 Hydrogen (XHigh)'],
  [1530, 'Gemini 4 Hydrogen (High)'],
  [1532, 'Gemini 4 Neon (High)'],
  [1533, 'Gemini 4 Neon (Medium)'],
  [1535, 'Gemini 4 Neon (XHigh)'],
  [1537, 'Orchestrator (Neon)'],
  [1668, 'Orchestrator (Argon)'],
  [1669, 'Gemini 4 Hydrogen (Orchestrator)']
])

export function decodeProtobufFields(bytes: Uint8Array | null | undefined): ProtobufFieldMap {
  const result: ProtobufFieldMap = new Map()
  if (!bytes || bytes.byteLength === 0) {
    return result
  }
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let offset = 0

  const readVarint = (): bigint => {
    let value = 0n
    for (let shift = 0n; shift < 70n && offset < data.length; shift += 7n) {
      const byte = data[offset++]
      value |= BigInt(byte & 127) << shift
      if ((byte & 128) === 0) {
        return value
      }
    }
    throw new Error('Invalid protobuf varint')
  }

  while (offset < data.length) {
    const key = Number(readVarint())
    const fieldNumber = key >>> 3
    const wireType = key & 7
    if (fieldNumber <= 0) {
      throw new Error('Invalid protobuf field number')
    }
    let value: ProtobufFieldValue
    if (wireType === 0) {
      value = Number(BigInt.asIntN(64, readVarint()))
    } else if (wireType === 1 || wireType === 2 || wireType === 5) {
      const length = wireType === 2 ? Number(readVarint()) : wireType === 1 ? 8 : 4
      if (length < 0 || offset + length > data.length) {
        throw new Error('Truncated protobuf payload')
      }
      value = data.subarray(offset, offset + length)
      offset += length
    } else {
      throw new Error(`Unsupported protobuf wire type: ${wireType}`)
    }
    const list = result.get(fieldNumber)
    if (list) {
      list.push(value)
    } else {
      result.set(fieldNumber, [value])
    }
  }
  return result
}

function firstNumber(map: ProtobufFieldMap, field: number, fallback = 0): number {
  const value = map.get(field)?.[0]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function firstBytes(map: ProtobufFieldMap, field: number): Uint8Array | null {
  const value = map.get(field)?.[0]
  return value instanceof Uint8Array ? value : null
}

function nestedMap(map: ProtobufFieldMap, field: number): ProtobufFieldMap {
  const bytes = firstBytes(map, field)
  if (!bytes) {
    return new Map()
  }
  try {
    return decodeProtobufFields(bytes)
  } catch {
    return new Map()
  }
}

function firstString(map: ProtobufFieldMap, field: number): string {
  const bytes = firstBytes(map, field)
  return bytes ? Buffer.from(bytes).toString('utf8') : ''
}

export function decodeProtobufMilliseconds(bytes: Uint8Array | null | undefined): number | null {
  if (!bytes || bytes.byteLength === 0) {
    return null
  }
  try {
    const map = decodeProtobufFields(bytes)
    const seconds = firstNumber(map, 1, 0)
    const nanos = firstNumber(map, 2, 0)
    const ms = seconds * 1000 + nanos / 1_000_000
    return Number.isFinite(ms) ? ms : null
  } catch {
    return null
  }
}

export function decodeStepCreatedMs(metadataBytes: Uint8Array | null | undefined): number | null {
  if (!metadataBytes || metadataBytes.byteLength === 0) {
    return null
  }
  try {
    const map = decodeProtobufFields(metadataBytes)
    return decodeProtobufMilliseconds(firstBytes(map, 1))
  } catch {
    return null
  }
}

export function decodeAgyGeneration(index: number, bytes: Uint8Array): DecodedAgyGeneration | null {
  try {
    const generation = decodeProtobufFields(bytes)
    const chat = nestedMap(generation, 1)
    const plannerConfig = nestedMap(generation, 3)
    const planExecute = nestedMap(plannerConfig, 60)
    const usage = nestedMap(chat, 4)
    const start = nestedMap(chat, 9)
    const context = nestedMap(start, 10)
    const breakdown = nestedMap(context, 3)

    const modelEnumRaw = firstNumber(chat, 3, 0)
    const modelEnum = modelEnumRaw > 0 ? modelEnumRaw : null
    const execEnumRaw = firstNumber(planExecute, 1, 0)
    const executionModelEnum = execEnumRaw > 0 ? execEnumRaw : null

    const stepIndices: number[] = []
    for (const raw of generation.get(2) ?? []) {
      if (typeof raw === 'number') {
        stepIndices.push(raw)
      } else {
        let acc = 0
        let shift = 0
        for (const byte of raw) {
          acc |= (byte & 127) << shift
          if ((byte & 128) !== 0) {
            shift += 7
          } else {
            stepIndices.push(acc)
            acc = 0
            shift = 0
          }
        }
      }
    }

    let requestId = ''
    for (const entryVal of chat.get(20) ?? []) {
      if (entryVal instanceof Uint8Array) {
        const entry = decodeProtobufFields(entryVal)
        if (firstString(entry, 1) === 'request_id') {
          requestId = firstString(entry, 2)
          break
        }
      }
    }

    const inputTokens = Math.max(0, firstNumber(usage, 2, 0))
    const outputTokens = Math.max(0, firstNumber(usage, 3, 0))
    const cacheReadTokens = Math.max(0, firstNumber(usage, 5, 0))
    const cacheWriteTokens = Math.max(0, firstNumber(usage, 6, 0))
    const thinkingTokens = Math.max(0, firstNumber(usage, 9, 0))
    const responseTokens = Math.max(0, firstNumber(usage, 10, 0))
    const providerInputTokens = usage.has(2) || usage.has(5) ? inputTokens + cacheReadTokens : null

    const contextMaxTokens = firstNumber(context, 4, 0)
    const categories: DecodedAgyContextCategory[] = []
    if (contextMaxTokens > 0) {
      const rawGroups = breakdown.get(1) ?? []
      rawGroups.forEach((rawGroup, groupIdx) => {
        if (!(rawGroup instanceof Uint8Array)) {
          return
        }
        const groupMap = decodeProtobufFields(rawGroup)
        const children: { label: string; tokens: number }[] = []
        for (const rawChild of groupMap.get(5) ?? []) {
          if (rawChild instanceof Uint8Array) {
            const childMap = decodeProtobufFields(rawChild)
            const childLabel = firstString(childMap, 1)
            const childTokens = firstNumber(childMap, 3, 0)
            if (childLabel && childTokens > 0) {
              children.push({ label: childLabel, tokens: childTokens })
            }
          }
        }
        const label = firstString(groupMap, 1)
        const tokens = firstNumber(groupMap, 4, 0)
        if (label && tokens > 0) {
          categories.push({ key: `group-${groupIdx}`, label, tokens, children })
        }
      })
    }

    const modelName =
      firstString(chat, 21) ||
      firstString(chat, 19) ||
      (modelEnum !== null ? (KNOWN_MODEL_ENUMS.get(modelEnum) ?? '') : '')

    return {
      index,
      executionId: firstString(generation, 4),
      requestId,
      error: firstString(generation, 5),
      stepIndices,
      modelName,
      modelEnum,
      executionModelEnum,
      role: executionModelEnum ? (modelEnum === executionModelEnum ? 'execution' : 'planner') : '',
      inputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      outputTokens,
      thinkingTokens,
      responseTokens,
      providerInputTokens,
      retries: Math.max(0, firstNumber(chat, 14, 0)),
      ttftMs: decodeProtobufMilliseconds(firstBytes(chat, 11)),
      streamingMs: decodeProtobufMilliseconds(firstBytes(chat, 12)),
      context:
        contextMaxTokens > 0
          ? {
              usedTokens: Math.max(0, firstNumber(context, 1, 0)),
              maxTokens: contextMaxTokens,
              categories
            }
          : null
    }
  } catch {
    return null
  }
}
