import { useState } from 'react'
import { initials } from '../lib/initials.ts'
import './PlayerAvatar.css'

interface PlayerAvatarProps {
  src: string
  label: string
  size?: number
}

function PlayerAvatar({ src, label, size = 32 }: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false)

  if (failed || !src) {
    return (
      <span
        className="player-avatar player-avatar-placeholder"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {initials(label)}
      </span>
    )
  }

  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="player-avatar"
      onError={() => setFailed(true)}
    />
  )
}

export default PlayerAvatar
