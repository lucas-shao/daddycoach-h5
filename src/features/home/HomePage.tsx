import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../../app/useSession'
import { DadAvatar } from './DadAvatar'
import {
  IconBook,
  IconCheckList,
  IconDevice,
  IconEyeWeek,
  IconGrid,
  IconIpad,
  IconMenu,
  IconNotePen,
  IconPhone,
  IconReport,
  IconShareImage,
  IconTrophy,
  IconWeek,
} from './HomeIcons'
import { ReleaseNotesSection } from './ReleaseNotesSection'
import { latestReleaseVersion, RELEASE_NOTES, type ReleaseNote } from './releaseNotes'
import styles from './HomePage.module.css'

const IPAD_FEATURES = [
  {
    title: '今日计划',
    desc: '完成一项就打一个勾，没完成也可以写下原因，简洁的指标栏帮你看清今天的进度。',
    icon: IconCheckList,
    tone: 'choice',
  },
  {
    title: '我的项目',
    desc: '预设和自定义项目都能新增、编辑、删除，过去的记录和个人最佳会一直保留。',
    icon: IconGrid,
    tone: 'must',
  },
  {
    title: '我的周计划',
    desc: '在一张列表里按天勾选，安排好这一周要做的事。',
    icon: IconWeek,
    tone: 'must',
  },
  {
    title: '成长记录',
    desc: '翻翻打卡日历，看看自己坚持了多久，又创造了哪些个人最佳。',
    icon: IconTrophy,
    tone: 'amber',
  },
  {
    title: '微信打卡分享',
    desc: '一键生成打卡分享图，把今天的小成就分享给家人和朋友。',
    icon: IconShareImage,
    tone: 'choice',
  },
  {
    title: '每日一诗',
    desc: '每天读一首诗，给自己留一点安静的时间。',
    icon: IconBook,
    tone: 'poem',
  },
] as const

const H5_FEATURES = [
  {
    title: '查看每日记录',
    desc: '看看孩子今天完成了哪些事，了解未完成的原因，也可以回顾过去的记录。',
    icon: IconReport,
    tone: 'choice',
  },
  {
    title: '写下鼓励',
    desc: '按天留一句纯文字鼓励，让孩子在 iPad 上看到爸爸想说的话。',
    icon: IconNotePen,
    tone: 'dad',
  },
  {
    title: '查看周计划',
    desc: '按天查看这一周的项目和完成状态，了解孩子自己的安排。',
    icon: IconEyeWeek,
    tone: 'must',
  },
  {
    title: '管理学习设备',
    desc: '查看已配对的设备，生成有效期为 10 分钟的配对码，或撤销设备。',
    icon: IconDevice,
    tone: 'ink',
  },
] as const

const ABOUT_PARAS = [
  '你好，我是卢卡斯少。',
  '一个喜欢折腾小工具的爸爸，也是一个四年级女孩的爸爸。',
  '女儿慢慢长大，我也在学着怎么做一个更好的爸爸。比起每天追着她问还有什么没做完，我更希望她能有自己的计划，知道自己想做什么，也能看见一点点积累起来的进步。',
  'DaddyCoach 就是这样诞生的。',
  '这是我送给女儿的一份小礼物，也记录着我们父女俩一起成长的日子。',
]

function toneClass(tone: string): string {
  if (tone === 'choice') return styles.iconChoice ?? ''
  if (tone === 'must') return styles.iconMust ?? ''
  if (tone === 'amber') return styles.iconAmber ?? ''
  if (tone === 'poem') return styles.iconPoem ?? ''
  if (tone === 'dad') return styles.iconDad ?? ''
  return styles.iconInk ?? ''
}

function scrollToTop() {
  const reduce =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

export function HomePage({ releaseNotes = RELEASE_NOTES }: { releaseNotes?: readonly ReleaseNote[] }) {
  const current = useSession()
  const location = useLocation()
  const loggedIn = current.authenticated
  const ctaLabel = loggedIn ? '进入工作台' : '家长登录'
  const ctaTo = loggedIn ? '/report' : '/login'
  const latestVersion = latestReleaseVersion(releaseNotes)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = 'home-mobile-nav'
  const navRef = useRef<HTMLElement>(null)
  const menuButtonId = useId()

  useEffect(() => {
    void import('./probeHomeSession')
      .then(({ probeHomeSession }) => probeHomeSession())
      .catch(() => {
        // 公开主页静默探测：失败时保持未登录展示
      })
  }, [])

  useEffect(() => {
    const id = location.hash.replace(/^#/, '')
    const frame = window.requestAnimationFrame(() => {
      if (!id) {
        if (location.pathname === '/') window.scrollTo(0, 0)
        return
      }
      document.getElementById(id)?.scrollIntoView({ block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location.hash, location.pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (navRef.current?.contains(target)) return
      setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [menuOpen])

  function onBrandClick(event: MouseEvent<HTMLAnchorElement>) {
    if (location.pathname === '/' && !location.hash) {
      event.preventDefault()
      scrollToTop()
    }
    setMenuOpen(false)
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <div className={styles.homePage}>
      <header className={styles.nav} ref={navRef}>
        <div className={`${styles.homeContainer} ${styles.navInner}`}>
          <Link to="/" className={styles.brand} onClick={onBrandClick}>
            <DadAvatar size={36} priority />
            <span>DaddyCoach</span>
          </Link>
          <nav className={styles.desktopNav} aria-label="主页导航">
            <Link to="/#features">功能介绍</Link>
            <Link to="/#release-notes">更新日志</Link>
            <Link to="/#about">关于作者</Link>
          </nav>
          <div className={styles.navActions}>
            <Link to={ctaTo} className={styles.navCta}>
              {ctaLabel}
            </Link>
            <button
              id={menuButtonId}
              type="button"
              className={styles.menuButton}
              aria-label={menuOpen ? '关闭导航' : '打开导航'}
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <IconMenu open={menuOpen} />
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav id={menuId} className={styles.mobileNav} aria-label="主页导航">
            <Link to="/#features" onClick={closeMenu}>
              功能介绍
            </Link>
            <Link to="/#release-notes" onClick={closeMenu}>
              更新日志
            </Link>
            <Link to="/#about" onClick={closeMenu}>
              关于作者
            </Link>
          </nav>
        ) : null}
      </header>

      <main>
        <section className={`${styles.homeContainer} ${styles.hero}`}>
          <div className={styles.heroCopy}>
            <p className={styles.identity}>
              <span className={styles.identityDot} aria-hidden="true" />
              一个四年级女孩的爸爸做的小工具
            </p>
            <h1>陪孩子，把每一天过成自己的计划</h1>
            <p className={styles.heroLead}>
              孩子在 iPad 上安排计划、完成打卡，家长在手机上看看进度、写下鼓励。让孩子多一点主动，也让爸爸的陪伴多一点温度。
            </p>
            <div className={styles.heroCtas}>
              <Link to={ctaTo} className={styles.primaryCta}>
                {ctaLabel}
              </Link>
              <Link to="/#features" className={styles.secondaryCta}>
                看看有哪些功能
              </Link>
            </div>
            <p className={styles.heroAuthor}>
              <DadAvatar size={28} priority />
              卢卡斯少 · DaddyCoach 作者
            </p>
          </div>
          <div className={styles.heroVisual} aria-hidden="true">
            <article className={styles.previewIpad}>
              <div className={styles.previewHead}>
                <span>iPad 孩子端 · 今日计划</span>
                <span className={styles.previewDone}>✓ 3/3</span>
              </div>
              <ul>
                <li>
                  <span className={styles.previewCheck}>✓</span>
                  阅读 30 分钟
                </li>
                <li>
                  <span className={styles.previewCheck}>✓</span>
                  练琴 20 分钟
                </li>
                <li>
                  <span className={styles.previewCheck}>✓</span>
                  跳绳 100 个
                </li>
              </ul>
            </article>
            <article className={styles.previewNote}>
              <DadAvatar size={40} priority />
              <div>
                <p className={styles.previewNoteLabel}>爸爸的留言 · 纯文字</p>
                <p>今天三项都自己完成了，爸爸看到你的坚持啦。</p>
              </div>
            </article>
          </div>
        </section>

        <section id="features" className={`${styles.homeContainer} ${styles.section}`} aria-labelledby="features-title">
          <h2 id="features-title" className={styles.sectionTitle}>
            孩子自己做，爸爸陪着看
          </h2>
          <p className={`${styles.sectionDesc} ${styles.featuresDesc}`}>
            一台 iPad，一部手机。孩子记录自己的每一天，爸爸也能及时送上一句鼓励。
          </p>

          <div className={styles.featureGroup}>
            <p className={`${styles.devicePill} ${styles.deviceIpad}`}>
              <IconIpad />
              iPad 孩子端
            </p>
            <h3 className={styles.groupTitle}>我的计划，我来完成</h3>
            <p className={styles.groupDesc}>从安排一周的小目标开始，慢慢学会为自己的每一天负责。</p>
            <div className={styles.ipadGrid}>
              {IPAD_FEATURES.map((item) => {
                const Icon = item.icon
                return (
                  <article key={item.title} className={styles.featureCard}>
                    <div className={styles.featureHead}>
                      <span className={`${styles.iconSlot} ${toneClass(item.tone)}`}>
                        <Icon />
                      </span>
                      <h4>{item.title}</h4>
                    </div>
                    <p>{item.desc}</p>
                  </article>
                )
              })}
              <article className={`${styles.featureCard} ${styles.featureCardDad}`}>
                <div className={styles.featureHead}>
                  <DadAvatar size={40} lazy />
                  <h4>爸爸今天想对你说</h4>
                </div>
                <p>看看爸爸今天写给你的话，听听配着背景音乐的鼓励语音，还有熟悉的爸爸漫画头像。</p>
              </article>
            </div>
          </div>

          <div className={styles.featureGroup}>
            <p className={`${styles.devicePill} ${styles.deviceH5}`}>
              <IconPhone />
              H5 家长端
            </p>
            <h3 className={styles.groupTitle}>孩子的努力，爸爸看得见</h3>
            <p className={styles.groupDesc}>在手机上打开 daddycoach.me，了解孩子的进度，也给她留一句想说的话。</p>
            <div className={styles.h5Grid}>
              {H5_FEATURES.map((item) => {
                const Icon = item.icon
                return (
                  <article key={item.title} className={styles.featureCard}>
                    <div className={styles.featureHead}>
                      <span className={`${styles.iconSlot} ${toneClass(item.tone)}`}>
                        <Icon />
                      </span>
                      <h4>{item.title}</h4>
                    </div>
                    <p>{item.desc}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <ReleaseNotesSection notes={releaseNotes} />

        <section id="about" className={`${styles.section} ${styles.proseSection}`} aria-labelledby="about-title">
          <div className={styles.proseContainer}>
            <div className={styles.aboutCard}>
              <DadAvatar className={styles.aboutAvatar} size={72} lazy />
              <h2 id="about-title" className={styles.aboutTitle}>
                关于作者
              </h2>
              <div className={styles.aboutBody}>
                {ABOUT_PARAS.map((para) => (
                  <p key={para}>{para}</p>
                ))}
                <p className={styles.aboutSign}>—— 卢卡斯少</p>
                <a
                  className={styles.blogLink}
                  href="https://lucasshao.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="访问卢卡斯少的个人博客，在新窗口打开"
                >
                  去我的博客看看 <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className={`${styles.homeContainer} ${styles.bottomCtaSection}`}>
          <div className={styles.bottomCta}>
            <h2>今天，也给孩子留一句鼓励吧</h2>
            <p>{loggedIn ? '回到工作台，看看孩子今天的小进步。' : '登录家长端，看看孩子今天完成了哪些事。'}</p>
            <Link to={ctaTo} className={styles.primaryCta}>
              {ctaLabel}
            </Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <p className={styles.footerBrand}>
          DaddyCoach · <Link to="/#release-notes">{latestVersion}</Link>
        </p>
        <p>
          <Link to="/" className={styles.footerDomain} onClick={onBrandClick}>
            daddycoach.me
          </Link>
        </p>
        <p className={styles.footerTagline}>爸爸卢卡斯少，做给女儿的小工具。</p>
      </footer>
    </div>
  )
}
