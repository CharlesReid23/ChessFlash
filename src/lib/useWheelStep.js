import { useEffect, useRef } from 'react'

const WHEEL_STEP = 50 // px of scrolling per move, less than one notch of a mouse wheel

// Calls onStep(1) when scrolling up over the element, and onStep(-1) when scrolling down.
// React's onWheel can't stop the page from scrolling, so add the listener here.
export function useWheelStep(elementRef, onStep) {
  const scrolledRef = useRef(0) // trackpads send many small scrolls, so add them up

  useEffect(() => {
    const element = elementRef.current

    function handleWheel(event) {
      if (event.ctrlKey) return // zooming the page
      event.preventDefault()
      if (event.buttons) return // dragging a piece

      // Some browsers measure in lines instead of pixels
      const pixels = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY
      if (pixels * scrolledRef.current < 0) scrolledRef.current = 0 // changed direction
      scrolledRef.current += pixels
      if (Math.abs(scrolledRef.current) < WHEEL_STEP) return

      const delta = scrolledRef.current < 0 ? 1 : -1
      scrolledRef.current = 0
      onStep(delta)
    }

    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [elementRef, onStep])
}
