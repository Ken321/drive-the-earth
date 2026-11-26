export const joyStickPipelineModule = () => {
  const radius = 35
  let activeTouch = null
  let centerX = 0
  let centerY = 0

  const joystick = document.createElement('div')
  joystick.id = 'joystick'
  joystick.className = 'joystick'

  const joystickFrame = document.createElement('div')
  joystickFrame.id = 'joystick-frame'
  joystickFrame.className = 'joystick-frame'
  joystick.appendChild(joystickFrame)

  const joystickBall = document.createElement('div')
  joystickBall.id = 'joystick-ball'
  joystickBall.className = 'joystick-ball'
  joystickFrame.appendChild(joystickBall)
  document.body.appendChild(joystick)

  const measureCenter = () => {
    const rect = joystickFrame.getBoundingClientRect()
    centerX = rect.left + rect.width / 2
    centerY = rect.top + rect.height / 2
  }

  const move = (touch) => {
    const x = Math.max(-radius, Math.min(radius, touch.clientX - centerX))
    const y = Math.max(-radius, Math.min(radius, touch.clientY - centerY))
    joystickBall.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
    document.dispatchEvent(new CustomEvent('joystickmove', {detail: {x, y}}))
  }

  const activeChange = (event) => {
    for (const touch of event.changedTouches) {
      if (touch.identifier === activeTouch) return touch
    }
    return null
  }

  const dragStart = (event) => {
    event.preventDefault()
    if (activeTouch !== null) return
    const touch = event.changedTouches[0]
    activeTouch = touch.identifier
    measureCenter()
    move(touch)
  }

  const dragMove = (event) => {
    event.preventDefault()
    const touch = activeChange(event)
    if (touch) move(touch)
  }

  const dragEnd = (event) => {
    if (!activeChange(event)) return
    activeTouch = null
    joystickBall.style.transform = ''
    document.dispatchEvent(new Event('joystickend'))
  }

  return {
    name: 'joy-stick',
    onStart: () => {
      joystickBall.addEventListener('touchstart', dragStart, {passive: false})
      joystickBall.addEventListener('touchmove', dragMove, {passive: false})
      joystickBall.addEventListener('touchend', dragEnd)
      joystickBall.addEventListener('touchcancel', dragEnd)
      window.addEventListener('resize', measureCenter)
    },
    onDetach: () => {
      joystickBall.removeEventListener('touchstart', dragStart)
      joystickBall.removeEventListener('touchmove', dragMove)
      joystickBall.removeEventListener('touchend', dragEnd)
      joystickBall.removeEventListener('touchcancel', dragEnd)
      window.removeEventListener('resize', measureCenter)
      if (activeTouch !== null) {
        activeTouch = null
        joystickBall.style.transform = ''
        document.dispatchEvent(new Event('joystickend'))
      }
    },
  }
}
