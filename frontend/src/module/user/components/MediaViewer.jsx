import { slidesOf, youtubeThumb } from '@app/lib/video'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/appContext'
import { usePaged } from '../hooks'
import { PersonTick } from './brand'
import { Avatar, Icon, IconButton, Press, Txt } from './ui'

// Photos and videos full screen (the client's call of 26 Dec 2026): it opens on the one that was pressed, and scrolling
// goes on to the next photos, or the next videos. In a fan club it stays with that club's posts.
// Matches mobile/src/screens/MediaScreen.js, so change both together.

function Media({ slide, active, onEnd }) {
  const { t } = useApp()
  const [failed, setFailed] = useState(false)
  if (slide.kind === 'photo') return <img src={slide.url} alt={t('post.photo', { n: slide.n, total: slide.total })} loading="lazy" />
  if (slide.kind === 'youtube') {
    return active
      ? <iframe src={`https://www.youtube-nocookie.com/embed/${slide.id}?autoplay=1&rel=0`} title="YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      : <img src={youtubeThumb(slide.id)} alt="" loading="lazy" />
  }
  // Only the video on screen downloads and plays.
  if (!active) return <Icon name="play" size={48} />
  if (failed) return <span>{t('post.videoError')}</span>
  return <video src={slide.url} controls autoPlay playsInline onEnded={onEnd} onError={() => setFailed(true)} />
}

export default function MediaViewer({ post, start = 0, onClose }) {
  const { t } = useApp()
  const navigate = useNavigate()
  const dialog = useRef(null)
  const list = useRef(null)
  const [index, setIndex] = useState(start)
  const kind = post.kind === 'photo' ? 'photo' : 'video'
  const more = usePaged('/posts', { feed: 'latest', media: kind, ...(post.club && { club_id: post.club.id }) })
  const slides = useMemo(
    () => [...slidesOf(post, kind), ...more.items.filter((p) => p.id !== post.id).flatMap((p) => slidesOf(p, kind))],
    [post, kind, more.items],
  )

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element.open) element.showModal()
    list.current.scrollTop = start * list.current.clientHeight
    list.current.focus()
    return () => element.close()
  }, [start])

  const go = (n) => {
    if (n >= 0 && n < slides.length) list.current.scrollTo({ top: n * list.current.clientHeight, behavior: 'smooth' })
  }
  const scrolled = (e) => {
    const { scrollTop, clientHeight } = e.currentTarget
    const n = Math.round(scrollTop / clientHeight)
    setIndex(n)
    if (n >= slides.length - 3 && more.hasNextPage && !more.isFetchingNextPage && !more.isFetchNextPageError) more.fetchNextPage()
  }
  // A focused video keeps its own arrow keys, such as for the volume.
  const pressed = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step || e.target.tagName === 'VIDEO') return
    e.preventDefault()
    go(index + step)
  }

  return (
    <dialog ref={dialog} className="viewer" aria-label={t(kind === 'photo' ? 'post.photo' : 'post.play', { n: index + 1, total: slides.length })}
      onKeyDown={pressed} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div ref={list} className="viewer-list" tabIndex={-1} onScroll={scrolled}>
        {slides.map((slide, n) => (
          <div key={slide.key} className="viewer-slide">
            <div className="viewer-stage">
              {Math.abs(n - index) <= 2 && <Media slide={slide} active={n === index} onEnd={() => go(n + 1)} />}
            </div>
            <Press className="viewer-about" onClick={() => { onClose(); navigate(`/posts/${slide.post.id}`) }}>
              {slide.post.author && <Avatar person={slide.post.author} size={36} />}
              <span className="flex">
                <span className="viewer-name"><Txt kind="label" lines={1}>{slide.post.author?.display_name}</Txt><PersonTick person={slide.post.author} size={14} /></span>
                {slide.post.body ? <Txt kind="small" lines={2} className="viewer-soft">{slide.post.body}</Txt> : null}
              </span>
              {slide.total > 1 && <Txt kind="small" className="viewer-soft">{slide.n}/{slide.total}</Txt>}
            </Press>
          </div>
        ))}
      </div>
      <div className="viewer-buttons">
        <IconButton icon="x" label={t('common.close')} onClick={onClose} />
        {index > 0 && <IconButton icon="chevron-up" label={t('viewer.previous')} onClick={() => go(index - 1)} />}
        {index < slides.length - 1 && <IconButton icon="chevron-down" label={t('viewer.next')} onClick={() => go(index + 1)} />}
      </div>
    </dialog>
  )
}
