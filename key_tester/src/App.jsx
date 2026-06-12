import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import words from './words.json'

const layers = [
  {
    name: 'Base',
    rows: [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ö'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Å', 'Ä', '.'],
      ['Ctrl/Esc', 'Shift/Space', 'Nav/Tab', 'Num/Enter', 'Shift/Bspc', 'Fun/RAlt'],
    ],
  },
  {
    name: 'Num',
    rows: [
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
      ['!', '@', '#', '$', '%', '&', '(', ')', '=', '?'],
      ['\\', '+', '-', '{', '[', '}', ']', ';', ':', '_'],
      ['Ctrl', 'Shift', 'trans', 'trans', 'trans', 'RAlt'],
    ],
  },
  {
    name: 'Nav',
    rows: [
      ['Ins', 'Home', 'Up', 'End', 'PgUp', 'WheelUp', 'WheelLeft', 'MouseUp', 'WheelRight', 'none'],
      ['Del', 'Left', 'Down', 'Right', 'PgDn', 'WheelDn', 'MouseLeft', 'MouseDown', 'MouseRight', 'none'],
      ['C-z', 'C-x', 'C-c', 'C-v', 'C-y', 'Menu', 'RShift', 'LCtrl', 'LAlt', 'RGui'],
      ['trans', 'trans', 'trans', 'Mouse2', 'Mouse1', 'Mouse3'],
    ],
  },
  {
    name: 'Fun',
    rows: [
      ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10'],
      ['BT0', 'BT1', 'BT2', 'BT3', 'BT_CLR', 'Print', 'ScrollLock', 'Pause', 'F11', 'F12'],
      ['LGui', 'LAlt', 'LCtrl', 'LShift', 'Menu', 'Reset', 'Bootloader', 'none', 'none', 'RGui'],
      ['Bootloader', 'Shift', 'Reset', 'trans', 'trans', 'trans'],
    ],
  },
]

function keyId(layerName, rowIndex, keyIndex) {
  return `${layerName}-${rowIndex}-${keyIndex}`
}

function isNotchPosition(rowIndex, keyIndex) {
  return rowIndex === 1 && (keyIndex === 3 || keyIndex === 6)
}

function layerSides(layer) {
  const topRows = layer.rows.slice(0, 3)
  const thumbRow = layer.rows[3]

  return [
    {
      name: 'Left',
      rows: [...topRows.map((row) => row.slice(0, 5)), thumbRow.slice(0, 3)],
      keyOffset: 0,
    },
    {
      name: 'Right',
      rows: [...topRows.map((row) => row.slice(5, 10)), thumbRow.slice(3, 6)],
      keyOffset: 5,
      thumbOffset: 3,
    },
  ]
}

function normalizeKey(event) {
  const key = event.key
  const code = event.code

  const navCtrlChordByCode = {
    KeyZ: 'C-z',
    KeyX: 'C-x',
    KeyC: 'C-c',
    KeyV: 'C-v',
    KeyY: 'C-y',
  }

  if (event.ctrlKey && navCtrlChordByCode[code]) {
    return navCtrlChordByCode[code]
  }

  const altGraph = event.getModifierState?.('AltGraph') ?? false
  const swedishSymbolChordByCode = {
    Comma: event.shiftKey ? ';' : null,
    Period: event.shiftKey ? ':' : null,
    Slash: event.shiftKey ? '_' : null,
    Minus: altGraph || (event.ctrlKey && event.altKey) ? '\\' : null,
  }

  if (swedishSymbolChordByCode[code]) {
    return swedishSymbolChordByCode[code]
  }

  const modifierKeys = new Set(['Alt', 'AltGraph', 'Control', 'Meta', 'Shift'])

  if (modifierKeys.has(key)) {
    const modifierByCode = {
      ControlLeft: 'Ctrl',
      ControlRight: 'Ctrl',
      ShiftLeft: 'Shift',
      ShiftRight: 'Shift',
      AltLeft: 'LAlt',
      AltRight: 'RAlt',
      MetaLeft: 'RGui',
      MetaRight: 'RGui',
    }

    return modifierByCode[code] ?? null
  }

  const swedishPositionByCode = {
    Semicolon: 'Ö',
    BracketLeft: 'Å',
    Quote: 'Ä',
  }

  if (swedishPositionByCode[code]) {
    return swedishPositionByCode[code]
  }

  const byKey = {
    ' ': 'Space',
    Escape: 'Esc',
    Backspace: 'Bspc',
    Enter: 'Enter',
    Tab: 'Tab',
    Home: 'Home',
    End: 'End',
    Insert: 'Ins',
    Delete: 'Del',
    PageUp: 'PgUp',
    PageDown: 'PgDn',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    ContextMenu: 'Menu',
    PrintScreen: 'Print',
    ScrollLock: 'ScrollLock',
    Pause: 'Pause',
  }

  const byCode = {
    Backquote: '\\',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Comma: ',',
    Period: '.',
    Slash: '-',
    Minus: '+',
    Equal: '=',
  }

  if (byKey[key]) {
    return byKey[key]
  }

  if (/^F\d{1,2}$/.test(key)) {
    return key
  }

  if (key.length === 1) {
    return key.toLocaleUpperCase('sv-SE')
  }

  if (byCode[code]) {
    return byCode[code]
  }

  return null
}

function eventId(event) {
  return `${event.code}:${event.location}`
}

const MIN_ACTIVE_MS = 120
const MAX_COMPLETED_WORDS = 8
const INACTIVE_MS = 10000

function formatSeconds(milliseconds) {
  return (milliseconds / 1000).toFixed(1)
}

function randomWord(exceptWord = '') {
  if (words.length === 0) {
    return ''
  }

  let word = words[Math.floor(Math.random() * words.length)]
  if (words.length > 1) {
    while (word === exceptWord) {
      word = words[Math.floor(Math.random() * words.length)]
    }
  }

  return word
}

function wordAction(event) {
  const isAltGraph = event.getModifierState?.('AltGraph') ?? false

  if (event.key === 'Backspace') {
    return { type: 'delete' }
  }

  if (event.key === 'Enter') {
    return { type: 'skip' }
  }

  if (event.key === ' ') {
    return { type: 'submit' }
  }

  if (event.key.length === 1) {
    if (event.metaKey || (event.ctrlKey && !isAltGraph) || (event.altKey && !isAltGraph)) {
      return null
    }

    return { type: 'append', value: event.key }
  }

  return null
}

function App() {
  const [activeKeys, setActiveKeys] = useState(() => new Set())
  const [releasedKeys, setReleasedKeys] = useState(() => new Set())
  const [wordPrompt, setWordPrompt] = useState(() => {
    const current = randomWord()
    return {
      completed: [],
      current,
      next: randomWord(current),
    }
  })
  const [typedWord, setTypedWord] = useState('')
  const [attemptedWord, setAttemptedWord] = useState(false)
  const [timing, setTiming] = useState({
    wordStartedAt: null,
    lastInputAt: null,
    excludeCurrentWord: false,
    totalWordMs: 0,
    timedWords: 0,
  })
  const [now, setNow] = useState(() => performance.now())
  const pressedEventIds = useRef(new Map())
  const releaseTimers = useRef(new Map())
  const timingRef = useRef(timing)

  const labelIndex = useMemo(() => {
    const index = new Map()

    layers.forEach((layer) => {
      layer.rows.forEach((row, rowIndex) => {
        if (rowIndex === 3) {
          return
        }

        row.forEach((label, keyIndex) => {
          const labels = label.split('/').map((part) => part.trim())
          labels.forEach((part) => {
            if (!index.has(part)) {
              index.set(part, [])
            }
            index.get(part).push(keyId(layer.name, rowIndex, keyIndex))
          })
        })
      })
    })

    return index
  }, [])

  const idsForLabel = useCallback((label) => {
    return labelIndex.get(label) ?? []
  }, [labelIndex])

  const commitTiming = useCallback((nextTiming) => {
    timingRef.current = nextTiming
    setTiming(nextTiming)
  }, [])

  const recordTypingActivity = useCallback(() => {
    const inputAt = performance.now()
    const currentTiming = timingRef.current
    const hadLongPause = currentTiming.lastInputAt !== null && inputAt - currentTiming.lastInputAt > INACTIVE_MS
    const nextTiming = {
      ...currentTiming,
      wordStartedAt: currentTiming.wordStartedAt === null || hadLongPause
        ? inputAt
        : currentTiming.wordStartedAt,
      lastInputAt: inputAt,
      excludeCurrentWord: currentTiming.excludeCurrentWord || hadLongPause,
    }

    commitTiming(nextTiming)
    setNow(inputAt)
  }, [commitTiming])

  const completeTimedWord = useCallback(() => {
    const completedAt = performance.now()
    const currentTiming = timingRef.current
    const shouldIncludeWord = currentTiming.wordStartedAt !== null && !currentTiming.excludeCurrentWord
    const nextTiming = {
      wordStartedAt: null,
      lastInputAt: currentTiming.lastInputAt,
      excludeCurrentWord: false,
      totalWordMs: shouldIncludeWord
        ? currentTiming.totalWordMs + (completedAt - currentTiming.wordStartedAt)
        : currentTiming.totalWordMs,
      timedWords: shouldIncludeWord
        ? currentTiming.timedWords + 1
        : currentTiming.timedWords,
    }

    commitTiming(nextTiming)
    setNow(completedAt)
  }, [commitTiming])

  const resetCurrentWordTiming = useCallback(() => {
    const resetAt = performance.now()
    const currentTiming = timingRef.current
    const nextTiming = {
      ...currentTiming,
      wordStartedAt: null,
      lastInputAt: resetAt,
      excludeCurrentWord: false,
    }

    commitTiming(nextTiming)
    setNow(resetAt)
  }, [commitTiming])

  function pressIds(ids) {
    if (ids.length === 0) {
      return
    }

    setActiveKeys((current) => {
      const next = new Set(current)
      ids.forEach((id) => next.add(id))
      return next
    })

    setReleasedKeys((current) => {
      const next = new Set(current)
      ids.forEach((id) => next.delete(id))
      return next
    })
  }

  function releaseIds(ids) {
    if (ids.length === 0) {
      return
    }

    setActiveKeys((current) => {
      const next = new Set(current)
      ids.forEach((id) => next.delete(id))
      return next
    })

    setReleasedKeys((current) => {
      const next = new Set(current)
      ids.forEach((id) => next.add(id))
      return next
    })
  }

  const isCurrentCorrect = typedWord === wordPrompt.current
  const isCurrentWrong = typedWord.length > 0 && !wordPrompt.current.startsWith(typedWord)
  const shouldShowWrong = isCurrentWrong || (attemptedWord && typedWord.length > 0 && !isCurrentCorrect)
  const remainingCurrentWord = wordPrompt.current.startsWith(typedWord)
    ? wordPrompt.current.slice(typedWord.length)
    : ''
  const currentElapsedMs = timing.wordStartedAt === null ? 0 : now - timing.wordStartedAt
  const averageWordMs = timing.timedWords === 0 ? 0 : timing.totalWordMs / timing.timedWords
  const isTypingActive = timing.lastInputAt !== null && now - timing.lastInputAt <= INACTIVE_MS

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(performance.now())
    }, 250)

    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    function shouldCapture(event) {
      const target = event.target
      const tagName = target?.tagName

      return !(
        target?.isContentEditable ||
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT'
      )
    }

    function handleKeyDown(event) {
      if (shouldCapture(event)) {
        event.preventDefault()
        event.stopPropagation()
      }

      const update = wordAction(event)
      if (update?.type === 'delete') {
        recordTypingActivity()
        setTypedWord((current) => current.slice(0, -1))
        setAttemptedWord(false)
      }

      if (event.repeat) {
        return
      }

      if (update?.type === 'submit') {
        recordTypingActivity()
        setAttemptedWord(true)

        if (isCurrentCorrect) {
          completeTimedWord()
          setWordPrompt((current) => {
            const nextCurrent = current.next
            return {
              completed: [...current.completed, current.current].slice(-MAX_COMPLETED_WORDS),
              current: nextCurrent,
              next: randomWord(nextCurrent),
            }
          })
          setTypedWord('')
          setAttemptedWord(false)
        }
      }

      if (update?.type === 'skip') {
        resetCurrentWordTiming()
        setWordPrompt((current) => {
          const nextCurrent = current.next
          return {
            ...current,
            current: nextCurrent,
            next: randomWord(nextCurrent),
          }
        })
        setTypedWord('')
        setAttemptedWord(false)
      }

      if (update?.type === 'append') {
        recordTypingActivity()
        setTypedWord((current) => current + update.value)
        setAttemptedWord(false)
      }

      const id = eventId(event)
      if (pressedEventIds.current.has(id)) {
        return
      }

      const releaseTimer = releaseTimers.current.get(id)
      if (releaseTimer) {
        window.clearTimeout(releaseTimer)
        releaseTimers.current.delete(id)
      }

      const label = normalizeKey(event)
      if (label) {
        const ids = idsForLabel(label)
        pressedEventIds.current.set(id, { ids, pressedAt: performance.now() })
        pressIds(ids)
      }
    }

    function handleKeyUp(event) {
      if (shouldCapture(event)) {
        event.preventDefault()
        event.stopPropagation()
      }

      const id = eventId(event)
      const pressed = pressedEventIds.current.get(id)
      if (pressed) {
        pressedEventIds.current.delete(id)
        const elapsed = performance.now() - pressed.pressedAt
        const delay = Math.max(0, MIN_ACTIVE_MS - elapsed)
        const timer = window.setTimeout(() => {
          releaseTimers.current.delete(id)
          if (!pressedEventIds.current.has(id)) {
            releaseIds(pressed.ids)
          }
        }, delay)
        releaseTimers.current.set(id, timer)
      }
    }

    function handleBlur() {
      const ids = [...pressedEventIds.current.values()].flatMap((pressed) => pressed.ids)
      pressedEventIds.current.clear()
      releaseTimers.current.forEach((timer) => window.clearTimeout(timer))
      releaseTimers.current.clear()
      releaseIds(ids)
    }

    window.addEventListener('keydown', handleKeyDown, { capture: true })
    window.addEventListener('keyup', handleKeyUp, { capture: true })
    window.addEventListener('blur', handleBlur)

    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
      window.removeEventListener('keyup', handleKeyUp, { capture: true })
      window.removeEventListener('blur', handleBlur)
    }
  }, [completeTimedWord, idsForLabel, isCurrentCorrect, recordTypingActivity, resetCurrentWordTiming])

  function clearKeys() {
    pressedEventIds.current.clear()
    releaseTimers.current.forEach((timer) => window.clearTimeout(timer))
    releaseTimers.current.clear()
    setActiveKeys(new Set())
    setReleasedKeys(new Set())
    const current = randomWord()
    setWordPrompt({
      completed: [],
      current,
      next: randomWord(current),
    })
    setTypedWord('')
    setAttemptedWord(false)
    const resetTiming = {
      wordStartedAt: null,
      lastInputAt: null,
      excludeCurrentWord: false,
      totalWordMs: 0,
      timedWords: 0,
    }
    commitTiming(resetTiming)
    setNow(performance.now())
  }

  return (
    <main className="tester">
      <header className="topbar">
        <div>
          <h1>Keyboard Tester</h1>
          <p>{activeKeys.size} pressed, {releasedKeys.size} released</p>
        </div>
        <button type="button" className="clear-button" onClick={clearKeys}>
          Clear
        </button>
      </header>

      <div className="typing-stats" aria-label="Typing timing">
        <span className={`typing-status ${isTypingActive ? 'is-active' : 'is-inactive'}`}>
          {isTypingActive ? 'ACTIVE' : 'INACTIVE'}
        </span>
        <span className="typing-stat">
          <span className="typing-stat-label">Time</span>
          <span className="typing-stat-value">{formatSeconds(currentElapsedMs)}s</span>
        </span>
        <span className="typing-stat">
          <span className="typing-stat-label">Avg</span>
          <span className="typing-stat-value">{formatSeconds(averageWordMs)}s</span>
        </span>
      </div>

      <div className="word-practice-slot" aria-label="Word practice" role="status">
        <div className="word-practice">
          {wordPrompt.completed.map((word, index) => (
            <span className="word-token word-token-complete" key={`${word}-${index}`}>
              {word}
            </span>
          ))}
          <span className={`word-token word-token-current ${isCurrentCorrect ? 'is-correct' : ''} ${shouldShowWrong ? 'is-wrong' : ''}`}>
            {typedWord.length > 0 ? typedWord : wordPrompt.current}
            {!shouldShowWrong && typedWord.length > 0 && remainingCurrentWord ? (
              <span className="word-token-rest">{remainingCurrentWord}</span>
            ) : null}
          </span>
          <span className="word-token word-token-next">
            {wordPrompt.next}
          </span>
        </div>
      </div>

      <div className="layers">
        {layers.map((layer) => (
          <section className="layer" key={layer.name} aria-labelledby={`${layer.name}-heading`}>
            <h2 id={`${layer.name}-heading`}>{layer.name}</h2>
            <div className="keyboard-split" role="group" aria-label={`${layer.name} layer keys`}>
              {layerSides(layer).map((side) => (
                <div className={`keyboard-half ${side.name.toLowerCase()}`} key={`${layer.name}-${side.name}`}>
                  <div className="keyboard">
                    <div className="finger-columns">
                      {side.rows[0].map((_, columnIndex) => (
                        <div className="finger-column" key={`${layer.name}-${side.name}-column-${columnIndex}`}>
                          {side.rows.slice(0, 3).map((row, rowIndex) => {
                            const label = row[columnIndex]
                            const id = keyId(layer.name, rowIndex, side.keyOffset + columnIndex)
                            const isActive = activeKeys.has(id)
                            const wasReleased = releasedKeys.has(id)
                            const isNotch = isNotchPosition(rowIndex, side.keyOffset + columnIndex)

                            return (
                              <button
                                type="button"
                                className={`key ${isActive ? 'is-active' : ''} ${wasReleased ? 'was-released' : ''} ${isNotch ? 'is-notch' : ''}`}
                                key={id}
                                aria-pressed={isActive}
                              >
                                {label}
                              </button>
                            )
                          })}
                        </div>
                      ))}
                    </div>

                    <div className={`key-row thumb-row ${side.name.toLowerCase()}-thumbs`}>
                      {side.rows[3].map((label, keyIndex) => {
                        const id = keyId(layer.name, 3, (side.thumbOffset ?? 0) + keyIndex)

                        return (
                          <button
                            type="button"
                            className="key"
                            key={id}
                            aria-pressed="false"
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}

export default App
