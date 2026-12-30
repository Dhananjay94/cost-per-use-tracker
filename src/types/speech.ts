export interface SpeechAlternativeLike { transcript: string }
export interface SpeechResultLike { readonly 0: SpeechAlternativeLike; readonly length: number; readonly isFinal: boolean }
export interface SpeechResultListLike { readonly [index: number]: SpeechResultLike; readonly length: number }
export interface SpeechResultEventLike extends Event { readonly results: SpeechResultListLike }

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechResultEventLike) => void) | null
  onerror: ((event: Event) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

export interface SpeechWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}
