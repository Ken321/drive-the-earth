export const skySampleScenePipelineModule = () => {
  let camera_
  const camTexture_ = new THREE.Texture()

  const TEXTURE = require('./assets/sky-textures/space.png')
  // Both asteroid marker names use the same rock and radius in the original courses.
  const stageObjects = {
    asteroid: {asset: require('./assets/sky-models/asteroid.glb'), radius: 15},
    calisto: {asset: require('./assets/sky-models/calisto.glb'), radius: 12},
    europe: {asset: require('./assets/sky-models/europe.glb'), radius: 7.5},
    ganymede: {asset: require('./assets/sky-models/ganymede.glb'), radius: 13},
    io: {asset: require('./assets/sky-models/io.glb'), radius: 9},
    jupiter: {asset: require('./assets/sky-models/jupiter.glb'), radius: 349.5},
    mars: {asset: require('./assets/sky-models/mars.glb'), radius: 16.5},
    mercury: {asset: require('./assets/sky-models/mercury.glb'), radius: 12},
    moon: {asset: require('./assets/sky-models/moon.glb'), radius: 8.5},
    neptune: {asset: require('./assets/sky-models/neptune.glb'), radius: 123},
    pluto: {asset: require('./assets/sky-models/pluto.glb'), radius: 5.5},
    saturn: {asset: require('./assets/sky-models/saturn.glb'), radius: 284},
    uranus: {asset: require('./assets/sky-models/uranus.glb'), radius: 67},
    venus: {asset: require('./assets/sky-models/venus.glb'), radius: 30},
    point: {asset: require('./assets/sky-models/cube.glb'), radius: 8},
    goal: {radius: 30},
  }
  const STAGE1_POSITION_MODEL = require('./assets/sky-models/stage1-position.glb')
  const STAGE2_POSITION_MODEL = require('./assets/sky-models/stage2-position.glb')
  const STAGE3_POSITION_MODEL = require('./assets/sky-models/stage3-position.glb')
  const PULLER_MODEL = require('./assets/sky-models/puller.glb')
  const PULLER_CHARACTER_MODEL = require('./assets/sky-models/character-fly.glb')
  const MUSIC_MP3 = require('./assets/sky-sounds/music.mp3')
  const FINISH_MUSIC_MP3 = require('./assets/sky-sounds/finish-music.mp3')
  const FINISH_VIDEO = require('./assets/images/salute.mp4')
  const VICTORY_VIDEO = require('./assets/images/victory.mp4')
  const FAILED_VIDEO = require('./assets/images/defeated.mp4')
  const ENGINE_MP3 = require('./assets/sky-sounds/engine.mp3')
  const POINTSOUND_MP3 = require('./assets/sky-sounds/point.mp3')
  const COLLISIONSOUND_MP3 = require('./assets/sky-sounds/collision.mp3')

  const loader = new THREE.GLTFLoader()
  const dracoLoader = new THREE.DRACOLoader()
  dracoLoader.setDecoderPath('./external/three/draco/')
  dracoLoader.preload()
  loader.setDRACOLoader(dracoLoader)

  let initialized = false
  let started = false
  let clearedStage = 0
  let currentStagePoint = 0
  let stage1Point = 0
  let stage2Point = 0
  let stage3Point = 0
  let currentLang = 'ja'
  let meteorSpeed = 0.1

  const defaultFps = 0.033  // 秒単位
  let fpsRatio = 1

  let lap1 = 0
  let lap2 = 0
  let lap3 = 0

  // animationmixer
  let mixer

  const clock = new THREE.Clock()
  let deltaTime = 0

  let stageWarmedUp = false

  // 惑星グループと回転のための中心
  const planetCenter = new THREE.Group()
  const planetGroup = new THREE.Group()
  planetCenter.add(planetGroup)
  planetGroup.rotation.set(Math.PI / 4, 0, 0)

  const collisionList = []

  const stageLayouts = new Map()
  const stageTemplates = new Map()
  let prepareFirstStage
  let transitionPending = false

  // 地球を牽引するキャラクター
  const puller = new THREE.Group()
  let pullCharacter

  // sfx
  let music
  let finishMusic
  let engineSound
  let pointSound
  let collisionSound

  let invertMaskBoolean = false
  const skyDebugMode = false  // TOGGLE SKY DEBUG MODE HERE

  // ジョイスティック入力値と、その結果の動きや回転のベクターなど
  let inputX = 0
  let inputY = 0
  let inputVelocity = 0
  const moveVelocity = new THREE.Vector3()
  const inputAxis = new THREE.Vector3(inputY, inputX, 0)
  let rotationVelocity = 0

  // Pre-allocated objects to avoid per-frame GC pressure
  const _tmpV1 = new THREE.Vector3()
  const _tmpV2 = new THREE.Vector3()
  const _tmpQ1 = new THREE.Quaternion()
  const _tmpQ2 = new THREE.Quaternion()
  const playerInStage = new THREE.Vector3()
  const _meteorVec = new THREE.Vector3()
  let reflectionFrame = 0

  // explosion
  const explosions = []
  const goals = []
  const explosionMaterial = new THREE.PointsMaterial({size: 1, color: 0xffffff})

  let hp = 10
  let hpInterval = 0

  // cubemap
  const renderTarget = new THREE.WebGLCubeRenderTarget(256, {
    format: THREE.RGBFormat,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    encoding: THREE.sRGBEncoding,
  })

  const refMat = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    color: 0xffffff,
    map: camTexture_,
  })

  // cubemap scene
  const cubeMapScene = new THREE.Scene()
  const cubeCamera = new THREE.CubeCamera(1, 1000, renderTarget)
  const sphere = new THREE.SphereGeometry(100, 15, 15)
  const sphereMesh = new THREE.Mesh(sphere, refMat)
  sphereMesh.scale.set(-1, 1, 1)
  sphereMesh.rotation.set(Math.PI, -Math.PI / 2, 0)
  cubeMapScene.add(sphereMesh)

  // スタート画面
  const startView = document.createElement('div')
  startView.id = 'startView'

  const startViewFlash = document.createElement('div')
  startViewFlash.id = 'startViewFlash'
  startView.appendChild(startViewFlash)

  // benchロゴとそれ以外は切り分ける
  const startViewMain = document.createElement('div')
  startViewMain.id = 'startViewMain'
  startView.appendChild(startViewMain)

  // 言語切り替えセグメンテッドボタン（右上固定）
  const langToggle = document.createElement('div')
  langToggle.id = 'langToggle'
  startViewMain.appendChild(langToggle)

  const langToggleJa = document.createElement('div')
  langToggleJa.className = 'langToggleItem active'
  langToggleJa.innerHTML = '日本語'
  langToggle.appendChild(langToggleJa)

  const langToggleEn = document.createElement('div')
  langToggleEn.className = 'langToggleItem'
  langToggleEn.innerHTML = 'English'
  langToggle.appendChild(langToggleEn)

  // スクロール可能なコンテンツ領域
  const startViewMainInner = document.createElement('div')
  startViewMainInner.id = 'startViewMainInner'
  startViewMain.appendChild(startViewMainInner)

  // タイトル
  const startViewTitle = document.createElement('div')
  startViewTitle.id = 'startViewTitle'
  startViewMainInner.appendChild(startViewTitle)

  const startViewTitleImage = document.createElement('div')
  startViewTitleImage.id = 'startViewTitleImage'
  startViewTitle.appendChild(startViewTitleImage)

  const startViewTitleLogo = document.createElement('div')
  startViewTitleLogo.id = 'startViewTitleLogo'
  startViewTitle.appendChild(startViewTitleLogo)

  // 説明１
  const startViewExp1 = document.createElement('div')
  startViewExp1.id = 'startViewExp1'
  startViewExp1.className = 'startViewExp'
  startViewMainInner.appendChild(startViewExp1)

  const startViewExp1Image = document.createElement('div')
  startViewExp1Image.className = 'startViewExpImage'
  startViewExp1.appendChild(startViewExp1Image)

  const startViewExp1Title = document.createElement('p')
  startViewExp1Title.className = 'startViewExpTitle'
  startViewExp1.appendChild(startViewExp1Title)

  const startViewExp1Text = document.createElement('p')
  startViewExp1Text.className = 'startViewExpText'
  startViewExp1.appendChild(startViewExp1Text)

  // 説明2
  const startViewExp2 = document.createElement('div')
  startViewExp2.id = 'startViewExp2'
  startViewExp2.className = 'startViewExp'
  startViewMainInner.appendChild(startViewExp2)

  const startViewExp2Image = document.createElement('div')
  startViewExp2Image.className = 'startViewExpImage'
  startViewExp2.appendChild(startViewExp2Image)

  const startViewExp2Title = document.createElement('p')
  startViewExp2Title.className = 'startViewExpTitle'
  startViewExp2.appendChild(startViewExp2Title)

  const startViewExp2Text = document.createElement('p')
  startViewExp2Text.className = 'startViewExpText'
  startViewExp2.appendChild(startViewExp2Text)

  // 説明3
  const startViewExp3 = document.createElement('div')
  startViewExp3.id = 'startViewExp3'
  startViewExp3.className = 'startViewExp'
  startViewMainInner.appendChild(startViewExp3)

  const startViewExp3Image = document.createElement('div')
  startViewExp3Image.className = 'startViewExpImage'
  startViewExp3.appendChild(startViewExp3Image)

  const startViewExp3Title = document.createElement('p')
  startViewExp3Title.className = 'startViewExpTitle'
  startViewExp3.appendChild(startViewExp3Title)

  const startViewExp3Text = document.createElement('p')
  startViewExp3Text.className = 'startViewExpText'
  startViewExp3.appendChild(startViewExp3Text)

  // スタートボタン（下部固定）
  const startButton = document.createElement('div')
  startButton.id = 'startButton'
  startViewMain.appendChild(startButton)

  // テキストコンテンツ（日英）
  const uiTexts = {
    ja: {
      exp1Title: 'カメラで空を見上げてください。',
      exp1Text: 'これは空にARを写して遊ぶゲームです。まずはカメラを空に向けてください。',
      exp2Title: '地球を運んで惑星衝突を避けるのが使命',
      exp2Text: 'あなたは地球を運んでいるロボットです。ジョイスティックを使って惑星衝突を避けてください。カメラの向いている方向に進むのでそれも重要です。',
      exp3Title: 'エナジーを欠かさないで',
      exp3Text: 'すぐにエネルギーが切れるので、エナジーボックスにぶつかりながら進んでください。',
      startButton: 'ゲームスタート',
    },
    en: {
      exp1Title: 'Look up at the sky with your camera.',
      exp1Text: 'This is an AR game played in the sky. First, point your camera toward the sky.',
      exp2Title: 'Your mission: carry the Earth and dodge planetary collisions',
      exp2Text: 'You are a robot carrying the Earth. Use the joystick to avoid planetary collisions. The direction your camera faces also determines your movement.',
      exp3Title: "Don't run out of energy",
      exp3Text: 'Energy drains quickly, so keep collecting energy boxes as you move.',
      startButton: 'START GAME',
    },
  }

  const updateTexts = (lang) => {
    const t = uiTexts[lang]
    startViewExp1Title.innerHTML = t.exp1Title
    startViewExp1Text.innerHTML = t.exp1Text
    startViewExp2Title.innerHTML = t.exp2Title
    startViewExp2Text.innerHTML = t.exp2Text
    startViewExp3Title.innerHTML = t.exp3Title
    startViewExp3Text.innerHTML = t.exp3Text
    startButton.innerHTML = t.startButton
  }
  updateTexts('ja')

  const switchLang = (lang) => {
    if (currentLang === lang) return
    currentLang = lang
    updateTexts(lang)
    if (lang === 'ja') {
      langToggleJa.classList.add('active')
      langToggleEn.classList.remove('active')
    } else {
      langToggleEn.classList.add('active')
      langToggleJa.classList.remove('active')
    }
  }
  langToggleJa.addEventListener('touchstart', (e) => { e.preventDefault(); switchLang('ja') })
  langToggleJa.addEventListener('click', () => switchLang('ja'))
  langToggleEn.addEventListener('touchstart', (e) => { e.preventDefault(); switchLang('en') })
  langToggleEn.addEventListener('click', () => switchLang('en'))

  document.body.appendChild(startView)

  const runTransition = async (button, prepare, enter) => {
    if (transitionPending || started) return
    transitionPending = true
    const label = button.dataset.stageAction || button.textContent
    button.textContent = currentLang === 'ja' ? '読み込み中…' : 'LOADING…'
    try {
      await prepare()
      button.textContent = label
      delete button.dataset.stageAction
      enter()
    } catch (error) {
      console.error('Could not load the stage', error)
      button.dataset.stageAction = label
      button.textContent = currentLang === 'ja' ? '再読み込み' : 'RETRY'
    } finally {
      transitionPending = false
    }
  }
  const startGame = () => {
    if (!prepareFirstStage) return
    runTransition(startButton, prepareFirstStage, () => {
      started = true
      startView.style.display = 'none'
      startButton.removeEventListener('touchstart', startGame)
    })
  }
  startButton.addEventListener('touchstart', startGame)

  // クリア画面
  const finishView = document.createElement('div')
  finishView.id = 'finishView'

  const finishViewMain = document.createElement('div')
  finishViewMain.id = 'finishViewMain'
  finishView.appendChild(finishViewMain)

  const finishViewTitle = document.createElement('div')
  finishViewTitle.id = 'finishViewTitle'
  finishViewMain.appendChild(finishViewTitle)

  const finishViewVideo = document.createElement('video')
  finishViewVideo.id = 'finishViewVideo'
  finishViewVideo.muted = true
  finishViewVideo.setAttribute('playsinline', '')
  finishViewMain.appendChild(finishViewVideo)

  const finishViewVideo2 = document.createElement('video')
  finishViewVideo2.id = 'finishViewVideo2'
  finishViewVideo2.muted = true
  finishViewVideo2.loop = true
  finishViewVideo2.setAttribute('playsinline', '')
  finishViewMain.appendChild(finishViewVideo2)

  const finishViewTime = document.createElement('div')
  finishViewTime.id = 'finishViewTime'
  finishViewMain.appendChild(finishViewTime)

  const finishViewTimeStage1 = document.createElement('div')
  finishViewTimeStage1.id = 'finishViewTimeStage1'
  finishViewTimeStage1.className = 'finishViewTimeStage'
  finishViewTime.appendChild(finishViewTimeStage1)

  const finishViewTimeStage1Title = document.createElement('p')
  finishViewTimeStage1Title.id = 'finishViewTimeStage1Title'
  finishViewTimeStage1Title.className = 'finishViewTimeStageTitle'
  finishViewTimeStage1Title.innerHTML = 'STAGE1'
  finishViewTimeStage1.appendChild(finishViewTimeStage1Title)

  const finishViewTimeStage1Num = document.createElement('p')
  finishViewTimeStage1Num.id = 'finishViewTimeStage1Num'
  finishViewTimeStage1Num.className = 'finishViewTimeStageNum'
  finishViewTimeStage1.appendChild(finishViewTimeStage1Num)

  const finishViewTimeStage2 = document.createElement('div')
  finishViewTimeStage2.id = 'finishViewTimeStage2'
  finishViewTimeStage2.className = 'finishViewTimeStage'
  finishViewTime.appendChild(finishViewTimeStage2)

  const finishViewTimeStage2Title = document.createElement('p')
  finishViewTimeStage2Title.id = 'finishViewTimeStage2Title'
  finishViewTimeStage2Title.className = 'finishViewTimeStageTitle'
  finishViewTimeStage2Title.innerHTML = 'STAGE2'
  finishViewTimeStage2.appendChild(finishViewTimeStage2Title)

  const finishViewTimeStage2Num = document.createElement('p')
  finishViewTimeStage2Num.id = 'finishViewTimeStage2Num'
  finishViewTimeStage2Num.className = 'finishViewTimeStageNum'
  finishViewTimeStage2.appendChild(finishViewTimeStage2Num)

  const finishViewTimeStage3 = document.createElement('div')
  finishViewTimeStage3.id = 'finishViewTimeStage3'
  finishViewTimeStage3.className = 'finishViewTimeStage'
  finishViewTime.appendChild(finishViewTimeStage3)

  const finishViewTimeStage3Title = document.createElement('p')
  finishViewTimeStage3Title.id = 'finishViewTimeStage3Title'
  finishViewTimeStage3Title.className = 'finishViewTimeStageTitle'
  finishViewTimeStage3Title.innerHTML = 'STAGE3'
  finishViewTimeStage3.appendChild(finishViewTimeStage3Title)

  const finishViewTimeStage3Num = document.createElement('p')
  finishViewTimeStage3Num.id = 'finishViewTimeStage3Num'
  finishViewTimeStage3Num.className = 'finishViewTimeStageNum'
  finishViewTimeStage3.appendChild(finishViewTimeStage3Num)

  const finishViewTimeTitle = document.createElement('p')
  finishViewTimeTitle.id = 'finishViewTimeTitle'
  finishViewTimeTitle.innerHTML = 'TOTAL'
  finishViewTime.appendChild(finishViewTimeTitle)

  const finishViewTimeNum = document.createElement('p')
  finishViewTimeNum.id = 'finishViewTimeNum'
  finishViewTimeNum.innerHTML = '00:00'
  finishViewTime.appendChild(finishViewTimeNum)

  const finishViewCredit = document.createElement('div')
  finishViewCredit.id = 'finishViewCredit'
  finishViewMain.appendChild(finishViewCredit)

  const finishViewCreditTitle = document.createElement('p')
  finishViewCreditTitle.innerHTML = 'Thanks to'
  finishViewCredit.appendChild(finishViewCreditTitle)

  const finishViewCreditText = document.createElement('p')
  finishViewCreditText.innerHTML = 'SFX: Music generated by Mubert https://mubert.com/render, sci-fi-alien-ufo-warble-86812.Pixabay.https://pixabay.com/sound-effects/?utm_source=link-attribution&amp;utm_medium=referral&amp;utm_campaign=music&amp;utm_content=86812, 森田交一.2010.戦闘19.https://maou.audio/se_battle19/, 森田交一.2010.マジカル07.https://maou.audio/se_magical07/    Textures: Chrisser.2012.Space Texture 011.https://www.flickr.com/photos/chrisser/7061563019,Digital Hourglass.Europa texture map by Digital Hourglass.https://static.wikia.nocookie.net/planet-texture-maps/images/9/91/Dh_europa_texture.png/revision/latest?cb=20211212221016, Solar System Scope.2014.https://www.solarsystemscope.com/textures/download/2k_mercury.jpg, Venus.https://static.wikia.nocookie.net/planet-texture-maps/images/1/19/Mars_Map.png/revision/latest?cb=20190402042909, NASA.2016.Map of Ganymede by Björn Jónsson and centered by J N Squire.jpg.https://commons.wikimedia.org/wiki/File:Map_of_Ganymede_by_Bj%C3%B6rn_J%C3%B3nsson_and_centered_by_J_N_Squire.jpg, A map of Callisto.https://bjj.mmedia.is/data/callisto/index.html'
  finishViewCredit.appendChild(finishViewCreditText)

  const continueButton = document.createElement('div')
  finishViewMain.appendChild(continueButton)
  continueButton.id = 'continueButton'
  continueButton.innerHTML = 'CONTINUE NEXT STAGE'

  document.body.appendChild(finishView)

  // 任務失敗画面
  const failedView = document.createElement('div')
  failedView.id = 'failedView'

  const failedViewMain = document.createElement('div')
  failedViewMain.id = 'failedViewMain'
  failedView.appendChild(failedViewMain)

  const failedViewTitle = document.createElement('div')
  failedViewTitle.id = 'failedViewTitle'
  failedViewMain.appendChild(failedViewTitle)

  const failedViewVideo = document.createElement('video')
  failedViewVideo.id = 'failedViewVideo'
  failedViewVideo.muted = true
  failedViewVideo.setAttribute('playsinline', '')
  failedViewMain.appendChild(failedViewVideo)

  const restartButton = document.createElement('div')
  restartButton.id = 'restartButton'
  restartButton.innerHTML = 'RESTART'
  failedViewMain.appendChild(restartButton)

  document.body.appendChild(failedView)

  const playResultVideo = (video, url) => {
    if (!video.hasAttribute('src')) video.src = url
    video.currentTime = 0
    video.play().catch(() => {})  // Playback can be interrupted when continuing immediately.
  }

  // リセンターボタンなど
  const recenterButton = document.createElement('div')
  document.body.appendChild(recenterButton)
  recenterButton.id = 'recenterButton'

  const recenterImage = document.createElement('div')
  recenterButton.appendChild(recenterImage)

  const recenterTxt = document.createElement('p')
  recenterButton.appendChild(recenterTxt)
  recenterTxt.innerHTML = 'Recenter<br>Scene'

  const handleRecenter = () => {
    XR8.LayersController.recenter()
  }
  recenterButton.addEventListener('touchstart', handleRecenter)

  if (skyDebugMode) {
    const invertMaskButton = document.createElement('div')
    document.body.appendChild(invertMaskButton)
    invertMaskButton.id = 'invertMaskButton'

    const invertMaskImage = document.createElement('div')
    invertMaskButton.appendChild(invertMaskImage)

    const invertMaskTxt = document.createElement('p')
    invertMaskButton.appendChild(invertMaskTxt)
    invertMaskTxt.innerHTML = 'Invert<br>Mask'

    const handleInvertMask = () => {
      invertMaskBoolean = !invertMaskBoolean
      XR8.LayersController.configure({layers: {sky: {invertLayerMask: invertMaskBoolean}}})
    }
    invertMaskButton.addEventListener('touchstart', handleInvertMask)
  }

  const statusBar = document.createElement('div')
  statusBar.id = 'statusBar'
  const statusBarInner = document.createElement('div')
  statusBarInner.id = 'statusBarInner'
  statusBar.appendChild(statusBarInner)
  const hpBar = document.createElement('div')
  hpBar.id = 'hpBar'
  hpBar.style.width = `${(hp / 20) * 100}%`
  statusBarInner.appendChild(hpBar)
  const hpGet = document.createElement('div')
  hpGet.id = 'hpGet'
  statusBarInner.appendChild(hpGet)
  const hpLost = document.createElement('div')
  hpLost.id = 'hpLost'
  statusBarInner.appendChild(hpLost)
  document.body.appendChild(statusBar)

  const createExplosion = (scene, position) => {
    const vertices = new Float32Array(100 * 3)
    for (let i = 0; i < vertices.length; i++) {
      vertices[i] = 10 * (Math.random() - 0.5)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
    const points = new THREE.Points(geometry, explosionMaterial)
    points.position.copy(position)
    scene.add(points)
    explosions.push({points, frames: 0})
  }

  const removeExplosion = ({points}) => {
    points.removeFromParent()
    points.geometry.dispose()
  }

  const updateExplosions = () => {
    for (let i = explosions.length - 1; i >= 0; i--) {
      const effect = explosions[i]
      if (effect.frames === 101) {
        removeExplosion(effect)
        explosions.splice(i, 1)
      } else {
        effect.frames++
        // Each particle travels 10% of its starting offset per frame.
        effect.points.scale.setScalar(1 + effect.frames * 0.1)
      }
    }
  }

  const createGoalTemplate = async () => {
    const boxes = []
    const cellCount = 5
    for (let x = 0; x < cellCount; x++) {
      for (let y = 0; y < cellCount; y++) {
        for (let z = 0; z < cellCount; z++) {
          boxes.push(new THREE.BoxGeometry(3, 3, 3).translate(
            6 * (x - cellCount / 2), 6 * (y - cellCount / 2), 6 * (z - cellCount / 2)
          ))
        }
      }
    }
    const geometry = THREE.BufferGeometryUtils.mergeBufferGeometries(boxes)
    const material = new THREE.MeshNormalMaterial({transparent: true, opacity: 0.7})
    const goal = new THREE.Mesh(geometry, material)
    let font
    try {
      font = await new THREE.FontLoader().loadAsync('./external/three/fonts/droid_sans_regular.typeface.json')
    } catch (error) {
      console.warn('Could not load the goal label', error)
      return goal
    }
    const textGeometry = new THREE.TextGeometry('GOAL', {font, size: 10, height: 1})
    textGeometry.center()
    const label = new THREE.Mesh(textGeometry, new THREE.MeshBasicMaterial({color: '#ccc'}))
    label.position.set(0, 20, 0)
    goal.add(label)
    return goal
  }

  const loadCached = (cache, key, load) => {
    if (!cache.has(key)) {
      cache.set(key, load().catch((error) => {
        cache.delete(key)
        throw error
      }))
    }
    return cache.get(key)
  }

  const loadStageTemplate = type => loadCached(stageTemplates, type, async () => {
    if (type === 'goal') return createGoalTemplate()
    const {scene} = await loader.loadAsync(stageObjects[type].asset)
    scene.castShadow = true
    if (type === 'point') {
      scene.scale.setScalar(0.5)
    }
    // Planet motions are applied to planetGroup. These local transforms stay fixed.
    scene.traverse((object) => {
      if (type === 'point' && object.isMesh) object.material.envMap = cubeCamera.renderTarget.texture
      object.updateMatrix()
      object.matrixAutoUpdate = false
    })
    return scene
  })

  const prepareStage = model => loadCached(stageLayouts, model, async () => {
    const {scene} = await loader.loadAsync(model)
    const placements = []
    const types = new Set()
    for (const marker of scene.children) {
      const match = /^[a-z]+/.exec(marker.name)
      const type = match && match[0]
      if (!Object.prototype.hasOwnProperty.call(stageObjects, type)) continue
      placements.push({type, position: marker.position})
      types.add(type)
    }
    const templates = new Map()
    await Promise.all(Array.from(types, async (type) => {
      templates.set(type, await loadStageTemplate(type))
    }))
    return placements.map(({type, position}) => ({
      type, position, template: templates.get(type), radiusSquared: stageObjects[type].radius ** 2,
    }))
  })

  const enterStage = (placements) => {
    for (const {type, position, radiusSquared, template} of placements) {
      const object = template.clone()
      object.position.copy(position)
      object.updateMatrix()
      planetGroup.add(object)
      if (type === 'goal') {
        goals.push(object)
      } else {
        collisionList.push({object, type, radiusSquared, hit: false})
      }
    }
    // Award collectibles from this frame before closing a completed stage.
    for (const object of goals) {
      collisionList.push({object, type: 'goal', radiusSquared: stageObjects.goal.radius ** 2, hit: false})
    }
    initialized = true
  }

  const clearStage = () => {
    // Clones share geometries and materials with templates used by the next stage.
    planetGroup.clear()
    collisionList.length = 0
    goals.length = 0
    explosions.forEach(removeExplosion)
    explosions.length = 0
    planetGroup.position.set(0, 0, 0)
    planetGroup.rotation.set(Math.PI / 4, 0, 0)
    planetCenter.rotation.set(0, 0, 0)
  }

  const pointGet = () => {
    currentStagePoint += 1
    if (hp < 20) {
      hpBar.style.opacity = 1
      hpGet.style.display = 'block'
      hpGet.style.left = `calc(${(hp / 20) * 100}% - 8px)`
      hpGet.style.animation = 'getSlide 0.3s ease'
      setTimeout(() => {
        hp += 1
        hpBar.style.width = `${(hp / 20) * 100}%`
        hpGet.style.display = 'none'
        hpGet.style.width = '0'
        hpGet.style.left = '0'
        hpBar.style.opacity = 0.5
      }, 300)
    }
  }

  const pointLost = (shake = false) => {
    hpBar.style.opacity = 1
    hp -= 1
    hpLost.style.display = 'block'
    hpLost.style.left = `calc(${(hp / 20) * 100}% - 8px)`
    hpBar.style.width = `${(hp / 20) * 100}%`
    hpLost.style.animation = 'lostSlide 0.3s ease'
    if (shake) {
      statusBar.style.animation = 'lostShake 1s ease'
    }
    setTimeout(() => {
      hpLost.style.display = 'none'
      hpLost.style.width = '0'
      hpLost.style.left = '0'
      hpBar.style.opacity = 0.5
      statusBar.style.animation = null
    }, 300)
  }

  const finish = () => {
    music.stop()
    if (engineSound.isPlaying) {
      engineSound.stop()
    }
    finishMusic.play()
    initialized = false
    started = false
    finishView.style.display = 'block'
    let finishTime

    switch (clearedStage) {
      case 0:
        stage1Point = currentStagePoint
        currentStagePoint = 0
        finishViewTimeStage1Num.innerHTML = `${Math.round(lap1 * 100) / 100} (bonus:${-stage1Point})`
        finishViewTimeNum.innerHTML = Math.round((lap1 - stage1Point) * 100) / 100
        playResultVideo(finishViewVideo, FINISH_VIDEO)
        break
      case 1:
        stage2Point = currentStagePoint
        currentStagePoint = 0
        finishViewTimeStage2Num.innerHTML = `${Math.round(lap1 * 100) / 100} (bonus:${-stage2Point})`
        finishViewTimeNum.innerHTML = Math.round((lap1 + lap2 - stage1Point - stage2Point) * 100) / 100
        playResultVideo(finishViewVideo, FINISH_VIDEO)
        break
      case 2:
        stage3Point = currentStagePoint
        currentStagePoint = 0
        finishViewTimeStage3Num.innerHTML = `${Math.round(lap3 * 100) / 100} (bonus:${-stage3Point})`
        finishViewTimeNum.innerHTML = Math.round((lap1 + lap2 + lap3 - stage1Point - stage2Point - stage3Point) * 100) / 100
        continueButton.innerHTML = 'RESTART GAME'
        finishViewMain.classList.add('finishAll')
        playResultVideo(finishViewVideo2, VICTORY_VIDEO)
        break
      case 3:
        stage1Point = currentStagePoint
        currentStagePoint = 0
        finishViewTimeStage1Num.innerHTML = `${Math.round(lap1 * 100) / 100} (bonus:${-stage1Point})`
        finishViewTimeStage2Num.innerHTML = ''
        finishViewTimeStage3Num.innerHTML = ''
        finishViewTimeNum.innerHTML = Math.round((lap1 - stage1Point) * 100) / 100
        continueButton.innerHTML = 'CONTINUE NEXT STAGE'
        finishViewMain.classList.remove('finishAll')
        playResultVideo(finishViewVideo, FINISH_VIDEO)
        break
      case 4:
        stage2Point = currentStagePoint
        currentStagePoint = 0
        finishViewTimeStage2Num.innerHTML = `${Math.round(lap2 * 100) / 100} (bonus:${-stage2Point})`
        finishViewTimeNum.innerHTML = Math.round((lap1 + lap2 - stage1Point - stage2Point) * 100) / 100
        playResultVideo(finishViewVideo, FINISH_VIDEO)
        break
      case 5:
        stage3Point = currentStagePoint
        currentStagePoint = 0
        finishViewTimeStage3Num.innerHTML = `${Math.round(lap3 * 100) / 100} (bonus:${-stage3Point})`
        finishViewTimeNum.innerHTML = Math.round((lap1 + lap2 + lap3 - stage1Point - stage2Point - stage3Point) * 100) / 100
        continueButton.innerHTML = 'RESTART GAME'
        finishViewMain.classList.add('finishAll')
        playResultVideo(finishViewVideo2, VICTORY_VIDEO)
        break
      default:
        break
    }
    clearStage()
    clearedStage += 1
  }

  const nextStageModel = () => {
    if (clearedStage === 1 || clearedStage === 4) return STAGE2_POSITION_MODEL
    if (clearedStage === 2 || clearedStage === 5) return STAGE3_POSITION_MODEL
    return STAGE1_POSITION_MODEL
  }
  const prepareNextStage = async () => enterStage(await prepareStage(nextStageModel()))

  const continueGame = () => runTransition(continueButton, prepareNextStage, () => {
    if (clearedStage === 2 || clearedStage === 3) meteorSpeed = 0.5
    if (clearedStage === 5) meteorSpeed = 1
    if (clearedStage > 5) meteorSpeed = 0.1
    if (clearedStage === 3) {
      lap1 = 0
      lap2 = 0
      lap3 = 0
    }
    handleRecenter()
    finishMusic.stop()
    music.play()
    started = true
    finishViewVideo.pause()
    finishViewVideo2.pause()
    finishView.style.display = 'none'
    // ステータスをリセットするか？
  })
  continueButton.addEventListener('touchstart', continueGame)

  const failed = () => {
    music.stop()
    if (engineSound.isPlaying) {
      engineSound.stop()
    }
    finishMusic.play()
    initialized = false
    started = false
    failedView.style.display = 'block'
    playResultVideo(failedViewVideo, FAILED_VIDEO)
    clearStage()
  }

  const restartGame = () => runTransition(restartButton, prepareNextStage, () => {
    handleRecenter()
    finishMusic.stop()
    music.play()
    hp = 9
    pointGet()
    started = true
    failedViewVideo.pause()
    failedView.style.display = 'none'
  })
  restartButton.addEventListener('touchstart', restartGame)

  // Create a sky scene
  const loadSFX = (camera) => {
    const audioListener = new THREE.AudioListener()
    camera.add(audioListener)
    const audioLoader = new THREE.AudioLoader()

    music = new THREE.Audio(audioListener)
    audioLoader.load(MUSIC_MP3, (buffer) => {
      music.setBuffer(buffer)
      music.setLoop(true)
      music.setVolume(0.03)
      music.play()
    })

    finishMusic = new THREE.Audio(audioListener)
    audioLoader.load(FINISH_MUSIC_MP3, (buffer) => {
      finishMusic.setBuffer(buffer)
      finishMusic.setLoop(false)
      finishMusic.setVolume(0.03)
    })

    engineSound = new THREE.Audio(audioListener)
    audioLoader.load(ENGINE_MP3, (buffer) => {
      engineSound.setBuffer(buffer)
      engineSound.setLoop(true)
      engineSound.setVolume(0.04)
    })

    pointSound = new THREE.Audio(audioListener)
    audioLoader.load(POINTSOUND_MP3, (buffer) => {
      pointSound.setBuffer(buffer)
      pointSound.setLoop(false)
      pointSound.setVolume(0.2)
    })
    collisionSound = new THREE.Audio(audioListener)
    audioLoader.load(COLLISIONSOUND_MP3, (buffer) => {
      collisionSound.setBuffer(buffer)
      collisionSound.setLoop(false)
      collisionSound.setVolume(0.05)
    })
  }

  const initSkyScene = ({scene, camera, renderer}) => {
    loadSFX(camera)

    renderer.outputEncoding = THREE.sRGBEncoding

    // Add soft white light to the scene.
    scene.add(new THREE.AmbientLight(0x404040, 7))

    // Add sky dome.
    const skyGeo = new THREE.SphereGeometry(1000, 16, 12)

    const textureLoader = new THREE.TextureLoader()
    const texture = textureLoader.load(TEXTURE)
    texture.encoding = THREE.sRGBEncoding
    texture.mapping = THREE.EquirectangularReflectionMapping
    const skyMaterial = new THREE.MeshBasicMaterial({
      map: texture,
    })

    const skyBox = new THREE.Mesh(skyGeo, skyMaterial)
    skyBox.material.side = THREE.BackSide
    scene.add(skyBox)
    skyBox.visible = true

    setTimeout(() => {
      startViewFlash.style.display = 'none'
      startViewMain.style.display = 'block'
      setTimeout(() => {
        startButton.style.animation = 'attention 1s ease infinite'
      }, 2000)
    }, 4000)

    document.addEventListener('joystickmove', (e) => {
      inputX = e.detail.x / 35
      inputY = e.detail.y / 35
      inputVelocity = 1
    })

    document.addEventListener('joystickend', (e) => {
      inputX = 0
      inputY = 0
      inputVelocity = 0
    })

    let firstStagePromise
    prepareFirstStage = () => {
      if (!firstStagePromise) {
        firstStagePromise = Promise.all([
          loader.loadAsync(PULLER_MODEL),
          loader.loadAsync(PULLER_CHARACTER_MODEL),
          prepareStage(STAGE1_POSITION_MODEL),
        ]).then(([earth, character, placements]) => {
          pullCharacter = character.scene
          mixer = new THREE.AnimationMixer(pullCharacter)
          mixer.clipAction(character.animations[0]).play()
          pullCharacter.scale.setScalar(0.1)
          pullCharacter.rotation.set(Math.PI / 4, Math.PI, 0)
          pullCharacter.position.set(0, 0, -1)
          puller.add(earth.scene, pullCharacter)
          scene.add(puller, planetCenter)
          enterStage(placements)
        }).catch((error) => {
          firstStagePromise = null
          throw error
        })
      }
      return firstStagePromise
    }
    // Start downloading while the instructions are visible. Start can retry a failed request.
    prepareFirstStage().catch(error => console.error('Could not preload the first stage', error))
  }
  // end initSkyScene

  const layerFound = ({detail}) => {
    if (detail?.name === 'sky') {
      XR8.LayersController.recenter()
    }
  }

  const makeRotation = (force = 0.0005) => {
    // インプット回転軸に入力されたX軸Y軸を入れてVector3にする
    _tmpV1.set(inputY, inputX, 0)
    // カメラの角度をかけて見た目上のX軸Y軸に変換
    _tmpV1.applyQuaternion(camera_.quaternion)
    // X軸Y軸の強さの平均を回転ボリュームとする
    const inputRotationVolume = (Math.abs(inputX) + Math.abs(inputY) / 2)
    // XYZいずれかの軸のプラスマイナスが反転している場合
    if (Math.sign(inputAxis.x) !== Math.sign(_tmpV1.x) ||
       Math.sign(inputAxis.y) !== Math.sign(_tmpV1.y) ||
        Math.sign(inputAxis.z) !== Math.sign(_tmpV1.z)
    ) {
      // 回転ボリュームが0.05以上だったら0.01弱める
      if (rotationVelocity > 0.05) {
        rotationVelocity -= 0.01
      }
    } else if (rotationVelocity < 10) {
      // 回転の向きは順向きなので、回転力*0.0025分追加する
      rotationVelocity += inputRotationVolume * force * fpsRatio
    }
    // インプット回転軸を0.05倍して弱める
    _tmpV1.multiplyScalar(0.05)
    // 弱めたインプット回転軸を回転軸に追加
    inputAxis.add(_tmpV1)
    // 追加した上でノーマライズして軸として正規化
    inputAxis.normalize()
    _tmpQ1.setFromAxisAngle(inputAxis, -(Math.PI / 18) * rotationVelocity)
    _tmpQ2.multiply(_tmpQ1)
  }

  const makeVelocity = () => {
    // 移動
    // 進行方向のVector3を一旦半分に弱める。
    moveVelocity.multiplyScalar(0.5)
    // 入力値に向けても動かす。
    _tmpV1.set(-inputX * 0.3, inputY * 0.3, 0)
    moveVelocity.add(_tmpV1)
    // カメラの見ている方向の真逆を進行方向に追加
    camera_.getWorldDirection(_tmpV2).negate()
    moveVelocity.add(_tmpV2)
    // 星達の回転を逆にしてapplyすることで、見た目上の向きを再現。
    planetCenter.getWorldQuaternion(_tmpQ1).invert()
    moveVelocity.applyQuaternion(_tmpQ1)
  }

  const reduceRotation = (resistance = 0.01) => {
    // 回転ボリュームがresistance以上だったらresistance分減らす
    if (rotationVelocity > resistance) {
      rotationVelocity -= resistance
    } else {
      // 回転ボリュームが0.01以下だったら回転を止める。回転軸もリセット。
      rotationVelocity = 0
      inputAxis.set(0, 0, 0)
    }
  }

  const reduceVelocity = (resistance = 0.01) => {
    if (moveVelocity.length() > resistance) {
      moveVelocity.multiplyScalar(1 - resistance)
    } else {
      moveVelocity.set(0, 0, 0)
    }
  }

  const animate = () => {
    if (!started || !initialized) return
    _tmpQ2.copy(camera_.quaternion)

    // 押されている間
    if (inputVelocity !== 0 && camera_) {
      if (!engineSound.isPlaying) {
        engineSound.play()
      }
      // 最大回転
      if (Math.abs(inputY) > 0.9 || Math.abs(inputX) > 0.9) {
        makeRotation(0.001)
        makeVelocity()
      } else if (Math.abs(inputY) > 0.1 || Math.abs(inputX) > 0.1) {
        makeRotation(0.0005)
        makeVelocity()
      } else {
        // 押しているだけ→直進
        reduceRotation(0.01)
        makeVelocity()
      }
    } else {
      if (engineSound.isPlaying) {
        engineSound.stop()
      }
      reduceRotation(0.005)
      reduceVelocity(0.01)
    }

    // 常に
    // inputAxisに対して、rotationVelocity度分回転する（rotationVelocityは常に正の値。マイナス回転はinputAxisで作る）
    planetCenter.rotateOnWorldAxis(inputAxis, (Math.PI / 180) * rotationVelocity)
    puller.quaternion.slerp(_tmpQ2, 0.04)

    if (Math.abs(pullCharacter.rotation.z) < Math.abs(inputX)) {
      pullCharacter.rotation.z += inputX * 0.05
    } else if (Math.abs(pullCharacter.rotation.z) > Math.abs(inputX) + 0.1 ||
          (Math.sign(pullCharacter.rotation.z) !== Math.sign(inputX) && Math.abs(inputX) > 0.2)) {
      pullCharacter.rotation.z > 0
        ? pullCharacter.rotation.z -= 0.2
        : pullCharacter.rotation.z += 0.2
    } else if (Math.abs(inputX) < 0.1) {
      pullCharacter.rotation.z = 0
    }

    // Math.PI / 4 (0.785)がXのデフォルト
    const curerntX = pullCharacter.rotation.x
    // 入力値よりも現在の角度が小さい
    if (Math.abs(curerntX) < Math.abs(inputY)) {
      pullCharacter.rotation.x -= inputY * 0.1
      // 入力値よりも現在の角度が0.1以上大きい or 現在の角度がと入力値が反転していて、かつ入力値の絶対値が0.1以上
    } else if (Math.abs(curerntX) > Math.abs(inputY) + 0.1 ||
      (Math.sign(curerntX) === Math.sign(inputY) && Math.abs(inputY) > 0.1)) {
      // 現在の角度の絶対値を減らす
      curerntX > 0 ? pullCharacter.rotation.x -= 0.1 : pullCharacter.rotation.x += 0.1
      // それ以外で、入力値の絶対値が0.1以下
    } else if (Math.abs(curerntX) < 0.1) {
      pullCharacter.rotation.x = 0
    }

    planetGroup.position.addScaledVector(moveVelocity, 0.2 * fpsRatio)

    fpsRatio = deltaTime / defaultFps
    mixer.update(deltaTime)
  }

  return {
    // Pipeline modules need a name. It can be whatever you want but must be unique within your app.
    name: 'sky-scene',
    onStart: () => {
      const {layerScenes, camera, renderer} = XR8.Threejs.xrScene()
      camera_ = camera

      initSkyScene({scene: layerScenes.sky.scene, camera, renderer})
      renderer.setAnimationLoop(animate)

      camera.position.set(0, 0, 0)

      XR8.LayersController.configure({
        coordinates: {
          origin: {
            position: camera.position,
            rotation: camera.quaternion,
          },
        },
      })
    },
    onUpdate: ({frameStartResult}) => {
      const {scene, renderer, layerScenes} = XR8.Threejs.xrScene()
      deltaTime = clock.getDelta()

      const sky = layerScenes.sky.scene
      if (!started || !initialized) {
        // Warm the first stage once, then skip drawing the world behind opaque menus.
        sky.visible = initialized && !stageWarmedUp
        if (sky.visible) stageWarmedUp = true
        return
      }
      sky.visible = true
      if (frameStartResult.cameraTexture && !frameStartResult.repeatFrame && reflectionFrame++ % 5 === 0) {
        renderer.properties.get(camTexture_).__webglTexture = frameStartResult.cameraTexture
        cubeCamera.update(renderer, cubeMapScene)
      }

      switch (clearedStage) {
        case 0:
          lap1 += deltaTime
          break
        case 1:
          lap2 += deltaTime
          break
        case 2:
          lap3 += deltaTime
          break
        case 3:
          lap1 += deltaTime
          break
        case 4:
          lap2 += deltaTime
          break
        case 5:
          lap3 += deltaTime
          break
        default:
          break
      }

      // 1フレームの長さ
      hpInterval += deltaTime
      if (hpInterval >= 4) {
        pointLost()
        hpInterval = 0
      }

      if (hp <= 0) {
        failed()
        return
      }
      _meteorVec.set(0, -meteorSpeed, meteorSpeed)
      planetGroup.position.add(_meteorVec)

      // All collision centers share this rigid parent; transform the player only once.
      planetGroup.updateWorldMatrix(true, false)
      planetGroup.worldToLocal(playerInStage.set(0, 0, 0))
      for (let i = 0; i < collisionList.length; i++) {
        const collider = collisionList[i]
        if (collider.hit) continue
        if (collider.object.position.distanceToSquared(playerInStage) >= collider.radiusSquared) continue
        collider.hit = true
        if (collider.type === 'point') {
          if (fpsRatio < 1.2) {
            camera_.getWorldDirection(_tmpV2).multiplyScalar(10)
            createExplosion(scene, _tmpV2)
          }
          collider.object.removeFromParent()
          if (pointSound.isPlaying) pointSound.stop()
          pointSound.play()
          pointGet()
        } else if (collider.type === 'goal') {
          if (pointSound.isPlaying) pointSound.stop()
          pointSound.play()
          finish()
          return
        } else {
          collisionSound.play()
          pointLost(true)
        }
      }

      updateExplosions()
      for (const goal of goals) goal.rotation.y -= 0.01
    },
    listeners: [
      {event: 'layerscontroller.layerfound', process: layerFound},
    ],
  }
}
