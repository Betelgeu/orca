import { describe, expect, it } from 'vitest'
import {
  decodeAgyGeneration,
  decodeProtobufFields,
  decodeProtobufMilliseconds
} from './agy-protobuf-decoder'

function encodeVarint(value: number): number[] {
  const bytes: number[] = []
  let v = value >>> 0
  while (v >= 0x80) {
    bytes.push((v & 0x7f) | 0x80)
    v >>>= 7
  }
  bytes.push(v)
  return bytes
}

function encodeVarintField(fieldNumber: number, value: number): Uint8Array {
  return Uint8Array.from([...encodeVarint((fieldNumber << 3) | 0), ...encodeVarint(value)])
}

function encodeBytesField(fieldNumber: number, payload: Uint8Array): Uint8Array {
  const header = [...encodeVarint((fieldNumber << 3) | 2), ...encodeVarint(payload.length)]
  const out = new Uint8Array(header.length + payload.length)
  out.set(header, 0)
  out.set(payload, header.length)
  return out
}

function encodeStringField(fieldNumber: number, text: string): Uint8Array {
  return encodeBytesField(fieldNumber, Buffer.from(text, 'utf8'))
}

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

describe('AGY native protobuf generation decoder', () => {
  it('decodes model, usage tokens, context categories, and latencies from gen_metadata bytes', () => {
    const usage = concatBytes([
      encodeVarintField(2, 12_500), // inputTokens
      encodeVarintField(3, 1_800), // outputTokens
      encodeVarintField(5, 42_000), // cacheReadTokens
      encodeVarintField(6, 500), // cacheWriteTokens
      encodeVarintField(9, 600) // thinkingTokens
    ])
    const catGroup = concatBytes([
      encodeStringField(1, 'System Prompt'),
      encodeVarintField(4, 15_000)
    ])
    const breakdown = encodeBytesField(1, catGroup)
    const context = concatBytes([
      encodeVarintField(1, 54_500),
      encodeBytesField(3, breakdown),
      encodeVarintField(4, 200_000)
    ])
    const start = encodeBytesField(10, context)
    const ttft = concatBytes([encodeVarintField(1, 0), encodeVarintField(2, 450_000_000)])
    const streaming = concatBytes([encodeVarintField(1, 2), encodeVarintField(2, 500_000_000)])
    const chat = concatBytes([
      encodeVarintField(3, 1532), // Gemini 4 Neon (High)
      encodeBytesField(4, usage),
      encodeBytesField(9, start),
      encodeBytesField(11, ttft),
      encodeBytesField(12, streaming),
      encodeVarintField(14, 1) // retries
    ])
    const generation = concatBytes([
      encodeBytesField(1, chat),
      encodeVarintField(2, 4),
      encodeStringField(4, 'exec-1')
    ])

    const decoded = decodeAgyGeneration(0, generation)
    expect(decoded).not.toBeNull()
    expect(decoded?.modelName).toBe('Gemini 4 Neon (High)')
    expect(decoded?.inputTokens).toBe(12_500)
    expect(decoded?.outputTokens).toBe(1_800)
    expect(decoded?.cacheReadTokens).toBe(42_000)
    expect(decoded?.cacheWriteTokens).toBe(500)
    expect(decoded?.providerInputTokens).toBe(54_500)
    expect(decoded?.ttftMs).toBe(450)
    expect(decoded?.streamingMs).toBe(2500)
    expect(decoded?.retries).toBe(1)
    expect(decoded?.context?.maxTokens).toBe(200_000)
    expect(decoded?.context?.categories[0]?.label).toBe('System Prompt')
  })

  it('handles truncated or malformed protobuf buffers gracefully', () => {
    expect(decodeAgyGeneration(0, Uint8Array.from([0x0a, 0x7f, 0x01]))).toBeNull()
    expect(decodeProtobufMilliseconds(null)).toBeNull()
    expect(decodeProtobufFields(new Uint8Array()).size).toBe(0)
  })
})
