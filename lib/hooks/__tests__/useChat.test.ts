import { renderHook, waitFor } from '@testing-library/react'
import { useChat } from '../useChat'

// Mock the useFetch hook
jest.mock('../useFetch', () => ({
  useFetch: jest.fn(),
}))

import { useFetch } from '../useFetch'

const mockUseFetch = useFetch as jest.MockedFunction<typeof useFetch>

describe('useChat', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns chat function and state', () => {
    mockUseFetch.mockReturnValue({
      data: null,
      error: null,
      loading: false,
      execute: jest.fn(),
      reset: jest.fn(),
    })

    const { result } = renderHook(() => useChat())

    expect(result.current).toHaveProperty('chat')
    expect(result.current).toHaveProperty('loading')
    expect(result.current).toHaveProperty('error')
    expect(result.current).toHaveProperty('data')
    expect(result.current).toHaveProperty('reset')
    expect(typeof result.current.chat).toBe('function')
  })

  it('calls execute with correct parameters when chat is invoked', async () => {
    const mockExecute = jest.fn().mockResolvedValue({
      message: 'Test response',
      done: true,
      error: null,
    })

    mockUseFetch.mockReturnValue({
      data: {
        message: 'Test response',
        done: true,
        error: null,
      },
      error: null,
      loading: false,
      execute: mockExecute,
      reset: jest.fn(),
    })

    const { result } = renderHook(() => useChat())

    await result.current.chat({
      message: 'Hello',
      conversationHistory: [],
    })

    await waitFor(() => {
      expect(mockExecute).toHaveBeenCalledWith({
        url: '/api/chat',
        body: JSON.stringify({
          message: 'Hello',
          conversationHistory: [],
        }),
      })
    })
  })

  it('handles errors correctly', async () => {
    const mockExecute = jest.fn().mockRejectedValue(new Error('Network error'))

    mockUseFetch.mockReturnValue({
      data: null,
      error: { message: 'Network error' },
      loading: false,
      execute: mockExecute,
      reset: jest.fn(),
    })

    const { result } = renderHook(() => useChat())

    const response = await result.current.chat({
      message: 'Hello',
      conversationHistory: [],
    })

    expect(response.error).toBeTruthy()
    expect(response.message).toBe('')
    expect(response.done).toBe(false)
  })
})

