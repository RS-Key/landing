// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

(() => {
  const preview = document.querySelector('.board-study .stage')
  const overlay = typeof viewer === 'undefined' ? null : viewer
  const base = document.currentScript.src
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (location.protocol === 'file:' || navigator.connection?.saveData ||
      (!preview && !overlay) || !window.IntersectionObserver || !window.ResizeObserver ||
      !window.DecompressionStream || !window.WebGL2RenderingContext) return

  // The relief texture stores the outermost surface on each side in millimetres.
  const boardSpace = `
    uniform bool capture;
    uniform vec4 boot;
    uniform vec2 printScale;
    uniform mat4 orientation;
    const float depthRange = 8.;`
  const vertex = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec4 paint;
    uniform vec3 lens;
    uniform vec2 framing;
    ${boardSpace}
    out vec3 local, eye;
    out vec4 base;

    void main() {
      local = position / 500.0;
      if (capture) {
        gl_Position = vec4(2. * local.xy * printScale, 0., 1.);
        return;
      }
      // Only the cap rises above the switch housing at 2.23 mm.
      if (boot.z > 0. && local.z > 2.23 && distance(local.xy, boot.xy) < 2.) {
        local.z = max(2.235, local.z - boot.z);
      }
      base = paint;
      vec3 p = mat3(orientation) * local;
      eye = p;
      float w = lens.x - p.z;
      vec2 xy = p.xy * lens.yz * (2. * framing.y);
      gl_Position = vec4(xy.x, xy.y + framing.x * w, -p.z * 3., w);
    }`
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D front, back, panel, previous, relief;
    uniform float fade;
    uniform bool display;
    uniform vec3 lens;
    ${boardSpace}
    in vec3 local, eye;
    in vec4 base;
    out vec4 color;

    float shadow(vec2 uv, vec3 ray, float distance, float level) {
      vec2 height = textureLod(relief, uv + ray.xy * printScale * distance, level).rg;
      float blocker = (local.z > 0. ? height.r : height.g) * depthRange;
      float gap = blocker - abs(local.z) - abs(ray.z) * distance;
      return smoothstep(.05, .32 + .3 * distance, gap);
    }

    void main() {
      if (capture) {
        color = vec4(local.z, -local.z, 0., 0.) / depthRange;
        return;
      }
      vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
      vec3 objectNormal = normalize(cross(dFdx(local), dFdy(local)));
      vec3 view = normalize(vec3(0., 0., lens.x) - eye);
      vec3 reflected = reflect(-view, n);
      float rim = 1. - clamp(dot(view, n), 0., 1.);
      if (base.a > .5) {
        vec3 current = texture(panel, base.xy).rgb;
        vec3 pixels = fade < 1. ? mix(texture(previous, base.xy).rgb, current, fade) : current;
        color = vec4(pixels + .04 * rim * rim, 1.);
        return;
      }

      // Face textures carry albedo and metallic. Vertical walls use vertex materials.
      vec2 uv = .5 + local.xy * printScale;
      bool rear = local.z < 0.;
      vec4 ink = rear ? texture(back, vec2(1. - uv.x, uv.y), -.35) : texture(front, uv, -.35);
      float plane = smoothstep(.78, .99, sign(local.z) * objectNormal.z);
      float face = display && !rear ? 0. : plane * smoothstep(.05, .49, ink.a);
      vec3 albedo = mix(base.rgb, ink.rgb, face);
      float metal = mix(base.a * 2., clamp(2. - 2. * ink.a, 0., 1.), face);

      // Intersect the reflection with a nearby studio surround in camera space.
      vec3 studio = normalize(reflected + 3. * eye / lens.x);
      vec3 key = normalize(vec3(-1., .62, .8));
      vec3 fill = normalize(vec3(.58, -.92, .48));
      float diffuse = .41 + .75 * max(dot(n, key), 0.) + .5 * max(dot(n, fill), 0.);
      float stripe = 1. - smoothstep(.03, .32, abs(studio.x + .26 * studio.y + .69));
      float softbox = 1. - smoothstep(.015, .35, abs(studio.x + .26 * studio.y + .22 * studio.z - .39));
      float shine = stripe + softbox * smoothstep(-.65, .25, studio.z);
      vec3 tint = mix(vec3(1.), albedo, .65 * metal);
      vec3 finish = albedo * sqrt(diffuse) * (1. - .2 * metal);
      finish += vec3(.005, .045, .06) * max(0., albedo.b - albedo.r);
      finish += tint * (shine * (.075 + .35 * metal * metal) + .14 * rim * rim);
      finish -= .75 * max(finish - .89, 0.);
      if (face > .0) {
        vec3 ray = transpose(mat3(orientation)) * mix(fill, key, smoothstep(-.35, .1, dot(n, key)));
        float shade = .45 * shadow(uv, ray, .32, 1.)
                    + .35 * shadow(uv, ray, .83, 2.)
                    + .2 * shadow(uv, ray, 1.65, 3.);
        finish *= 1. - .56 * shade * face;
      }
      if (display && !rear) {
        float glass = smoothstep(.14, .52, -reflected.y) * (1. - smoothstep(.02, .17, abs(view.x + .025)));
        finish += .15 * glass * plane;
      }
      if (boot.w > 0. && !rear) {
        float r = distance(local.xy, vec2(0., 1.98));
        vec3 glow = vec3(.08, .76, 1.);
        finish = mix(finish, vec3(.83, 1., 1.), boot.w * (1. - smoothstep(.28, .74, r)));
        finish += boot.w * glow * (.8 * exp(-.46 * r * r) + .36 * exp(-.09 * r * r));
      }
      color = vec4(finish, 1.);
    }`

  function captureRelief(gl, uniform, map, unit, count) {
    // One top-down pass per mesh. MAX keeps the highest component on each face.
    const relief = gl.createTexture()
    const target = gl.createFramebuffer()
    const width = map.naturalWidth / 2, height = map.naturalHeight / 2
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, relief)
    gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RG8, width, height)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, relief, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false
    gl.viewport(0, 0, width, height)
    gl.uniform1i(uniform('capture'), 1)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MAX)
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(target)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform1i(uniform('capture'), 0)
    gl.uniform1i(uniform('relief'), unit)
    return true
  }

  function renderer(canvas, data, maps, panels, boardSurface, boot) {
    const gl = canvas.getContext('webgl2', { powerPreference: 'low-power', antialias: true })
    if (!gl) return
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    const uniform = name => gl.getUniformLocation(program, name)
    const framing = uniform('framing')
    const orientation = uniform('orientation')
    const fade = uniform('fade')
    const panel = uniform('panel')
    const previous = uniform('previous')
    gl.uniform1i(uniform('back'), maps.length - 1)
    gl.uniform1i(uniform('display'), panels.length > 0 ? 1 : 0)
    // Front camera (rotation, distance, focal scales), UV scales, then indexed geometry.
    const lens = new Float32Array(data, 36, 3)
    gl.uniform3fv(uniform('lens'), lens)
    gl.uniform2fv(uniform('printScale'), new Float32Array(data, 48, 2))
    const bytes = new DataView(data).getUint32(56, true) * 10
    const vertices = new Int16Array(data, 60, bytes / 2)
    const indices = new Uint16Array(data, 60 + bytes)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0)
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 10, 6)
    gl.enableVertexAttribArray(0)
    gl.enableVertexAttribArray(1)

    const images = maps.concat(panels)
    const textures = images.map(() => gl.createTexture())
    function upload(image, i) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, textures[i])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    images.forEach(upload)

    if (!captureRelief(gl, uniform, maps[0], images.length, indices.length)) return
    const surface = boardSurface(canvas, lens, vertices, indices, boot)
    const button = boot && uniform('boot')
    let view, offset, zoom
    return {
      hit: event => surface(event, view, offset, zoom),
      updateDisplay(screens) {
        screens.forEach((image, i) => { upload(image, i + maps.length) })
      },
      select(from, to) {
        gl.uniform1i(previous, maps.length + from)
        gl.uniform1i(panel, maps.length + to)
      },
      draw(matrix, lift, scale, mix, press) {
        if (button) gl.uniform4f(button, boot.x, boot.y, press.travel, press.led)
        view = matrix
        offset = lift
        zoom = scale
        gl.uniform1f(fade, mix)
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.uniform2f(framing, lift, scale)
        gl.uniformMatrix4fv(orientation, false, matrix.toFloat32Array())
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
      },
    }
  }

  const tau = 2 * Math.PI
  const degrees = 360 / tau

  function boardLabels(node, data, bootPin) {
    const [a, b, c, d, e, f, g, h, i, distance, fx, fy] = new Float32Array(data, 0, 12)
    const camera = new DOMMatrix([a, b, c, 0, d, e, f, 0, g, h, i, 0, 0, 0, 0, 1])
    const sides = [...node.querySelectorAll('.labels svg')].map(svg => {
      const { width, height } = svg.viewBox.baseVal
      return [...svg.querySelectorAll('circle')].map(circle => {
        const point = new DOMPoint(...circle.dataset.point.split(' ').map(Number))
        const raised = point.z
        const line = circle.previousElementSibling.points
        const tip = line.getItem(0), joint = line.getItem(1)
        const vertical = tip.x === joint.x, horizontal = tip.y === joint.y
        return (matrix, lift, scale, travel) => {
          if (circle === bootPin) point.z = raised - travel
          const { x, y, z } = point.matrixTransform(matrix)
          const u = width * (0.5 + scale * fx * x / (distance - z))
          const v = height * (0.5 - lift / 2 - scale * fy * y / (distance - z))
          circle.cx.baseVal.value = tip.x = u
          circle.cy.baseVal.value = tip.y = v
          if (vertical) joint.x = u
          if (horizontal) joint.y = v
        }
      })
    })
    return {
      camera,
      place(matrix, lift, rear, scale = 1, travel = 0) {
        for (const pin of sides[rear ? 1 : 0] ?? []) pin(matrix, lift, scale, travel)
      },
    }
  }

  async function load(name) {
    const response = await fetch(new URL(`assets/${name}.mesh?v=4`, base), { priority: name === 'one' ? 'high' : 'low' })
    if (!response.ok) throw new Error('Model unavailable')
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }

  async function texture(src) {
    const image = new Image()
    image.src = new URL(src, base).href
    await image.decode()
    return image
  }

  function stage(node, name, textures) {
    const bootLabel = node.querySelector('.boot')
    const pin = bootLabel && node.querySelector('[data-boot]')
    const boot = pin && new DOMPoint(...pin.dataset.point.split(' ').map(Number))
    const lcd = name === 'lcd'
    const figure = node.closest('figure')
    const flip = figure.querySelector('.flip')
    const back = figure.querySelector('[aria-controls="display-back"]')
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    const screens = [...figure.querySelectorAll('[data-panel]')]
    let screen = screens[0]
    const rest = () => (flip || back).getAttribute('aria-pressed') === 'true' ? Math.PI : 0
    let visible = false, started = false, gpu, frame = 0
    let yaw = 0, pitch = 0, roll = 0, lift = 0, mix = 1
    let seconds = 0, last = 0, near = 0, hover = false
    let setup, revision = 0
    let drag, motion, callouts, press

    function measure() {
      const bounds = canvas.getBoundingClientRect()
      const ratio = Math.min(Math.max(1.25, devicePixelRatio), 2, 960 / bounds.width)
      const width = Math.round(bounds.width * ratio), height = Math.round(bounds.height * ratio)
      if (canvas.width === width && canvas.height === height) return false
      canvas.width = width
      canvas.height = height
      return true
    }

    const active = () => visible && !document.hidden && !overlay?.open && !reduced.matches

    function paint() {
      // The playground's rest pose uses different periods for sway, pitch and height.
      const time = reduced.matches ? 0 : seconds
      const sway = Math.sin(time * 0.55) * 0.16
      const tilt = Math.sin(time * 0.8) * 0.035
      const bob = -Math.sin(time * 0.9) * 0.016
      const swing = 1 - 0.65 * near, lean = 1 - 0.5 * near
      const matrix = new DOMMatrix()
      if (press.moving) matrix.rotateSelf(press.tilt * degrees, press.turn * degrees, 0)
      if (lcd) {
        matrix.rotateSelf(((0.16 + tilt) * lean + pitch) * degrees, 0, 0)
          .rotateSelf(0, (-0.52 + sway) * swing * degrees, 0)
          .rotateSelf(0, 0, (0.05 * (1 - near) + roll) * degrees)
          .rotateSelf(0, yaw * degrees, 0)
      } else {
        matrix.rotateSelf((pitch + tilt * lean) * degrees, 0, roll * degrees)
          .multiplySelf(callouts.camera)
          .rotateSelf(0, (yaw + sway * swing) * degrees, 0)
      }
      const scale = press.scale - lift * (lcd ? 0.075 : 0.04) - (lcd ? 0 : Math.max(0, pitch + press.tilt) * 0.31)
      if (callouts && !motion && !drag?.active) callouts.place(matrix, bob, yaw !== 0, scale, press.travel)
      gpu.draw(matrix, bob + lift * (lcd ? 0.025 : 0.045), scale, mix, press)
    }

    function moving(value) {
      node.classList.toggle('moving', value)
      if (bootLabel) bootLabel.disabled = value || !active() || rest() !== 0
    }

    function settle() {
      motion = null
      yaw = rest()
      pitch = roll = lift = 0
      mix = 1
      moving(false)
    }

    function request() {
      if (gpu && active() && !frame) frame = requestAnimationFrame(draw)
    }

    function draw(now) {
      frame = 0
      if (!active()) return
      if (drag?.active && !press.moving) {
        last = 0
        paint()
        return
      }
      // Idle motion only needs 30 fps. A drag follows the pointer at native refresh.
      const elapsed = last ? now - last : 0
      const easing = Math.abs(Number(hover) - near) > 0.01
      if (last && !drag?.active && elapsed < (motion || easing || press.moving ? 15 : 32)) return request()
      last = now
      const step = Math.min(elapsed, 100)
      press.step(step)
      seconds += step / 1000
      near += (Number(hover) - near) * (1 - Math.exp(-step / 140))
      if (motion) {
        motion.start ??= now
        const progress = (now - motion.start) / motion.duration
        if (progress >= 1) settle()
        else {
          // Match the speed of the hand on release and reach the selected face at rest.
          const t = progress * progress * (3 - 2 * progress) + motion.speed * progress * (1 - progress) ** 2
          const peak = Math.sin(Math.PI * t) * motion.arc
          yaw = motion.from + (motion.to - motion.from) * t
          pitch = motion.pitch * (1 - t) + peak * (lcd ? 0.085 : 0.14)
          roll = motion.roll * (1 - t) - peak * (lcd ? 0.075 : 0.1)
          lift = motion.lift * (1 - t) + peak
          mix = motion.crossfade ? t : 1
        }
      }
      paint()
      request()
    }

    function turn(crossfade = false) {
      if (!gpu) return
      if (!active()) {
        settle()
        paint()
        return
      }
      moving(true)
      const to = rest()
      const from = yaw - Math.round((yaw - to) / tau) * tau
      const arc = Math.abs(to - from) / Math.PI
      const duration = crossfade ? 180 : 280 + 520 * arc
      const speed = drag?.speed && arc ? Math.max(0, Math.min(3, drag.speed * duration / (to - from))) : 0
      motion = { from, to, pitch, roll, lift, arc, duration, crossfade, speed }
      request()
    }

    function fallback() {
      cancelAnimationFrame(frame)
      drag = motion = null
      if (callouts) {
        callouts.place(callouts.camera, 0, false)
        callouts.place(callouts.camera.rotate(0, 180, 0), 0, true)
      }
      if (bootLabel) bootLabel.disabled = true
      gpu = setup = null
      canvas.remove()
      node.classList.remove('moving', 'interactive')
      figure.classList.remove('pending')
      if (lcd) {
        for (const image of node.querySelectorAll('img')) image.loading = 'eager'
      }
    }
    canvas.addEventListener('webglcontextlost', fallback)

    function enter() {
      if (started) return
      started = true
      setup = Promise.all([
        load(name),
        import('./press.js?v=4'),
        Promise.all(textures.map(texture)),
      ])
      refresh()
    }

    // A theme switch can interrupt decode(), even midway through the first load.
    async function refresh() {
      if (!setup && !gpu) return
      const current = ++revision
      try {
        const dark = document.documentElement.dataset.theme === 'dark'
        const [initial, panels] = await Promise.all([
          setup,
          Promise.all(screens.map(button => texture(dark ? button.dataset.panelDark : button.dataset.panel))),
        ])
        if (current !== revision) return
        if (!initial) {
          if (gpu) {
            gpu.updateDisplay(panels)
            paint()
          }
          return
        }
        setup = null
        const [model, { boardSurface, boardPress }, maps] = initial
        if (document.hidden || reduced.matches) {
          started = false
          return
        }
        gpu = renderer(canvas, model, maps, panels, boardSurface, boot)
        if (!gpu) return fallback()
        press = boardPress()
        if (lcd) gpu.select(0, screens.indexOf(screen))
        else callouts = boardLabels(node, model, pin)
        node.prepend(canvas)
        node.classList.add('interactive')
        measure()
        settle()
        paint()
        figure.classList.remove('pending')
        request()
      } catch {
        // The static renders and the CSS flip also work offline and without WebGL.
        if (current === revision) fallback()
      }
    }

    function update() {
      if (bootLabel) bootLabel.disabled = !gpu || !active() || !!motion || rest() !== 0
      if (active()) {
        if (gpu) request()
        else enter()
        return
      }
      cancelAnimationFrame(frame)
      frame = last = 0
      if (gpu && (drag || press.moving || motion || reduced.matches)) {
        press.reset()
        drag = null
        settle()
        if (reduced.matches) near = 0
        paint()
      }
    }

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    }).observe(node)
    if (name === 'one') figure.classList.add('pending')
    // Prepare the display just ahead of a scroll. Only the viewport observer starts the loop.
    if (lcd) {
      document.addEventListener('previewthemechange', refresh)
      new IntersectionObserver(([entry], observer) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        if (!reduced.matches && !document.hidden) enter()
      }, { rootMargin: '320px 0px' }).observe(node)
    }
    reduced.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    if (overlay) new MutationObserver(update).observe(overlay, { attributes: true, attributeFilter: ['open'] })
    new ResizeObserver(() => {
      if (gpu && measure()) paint()
    }).observe(node)
    node.addEventListener('pointerenter', event => { hover = event.pointerType === 'mouse' })

    flip?.addEventListener('click', () => turn())
    figure.querySelector('.modes')?.addEventListener('viewchange', event => {
      const button = event.target
      if (button !== back && button !== screen) {
        gpu?.select(screens.indexOf(screen), screens.indexOf(button))
        screen = button
        if (yaw === 0) return turn(true)
      }
      if (yaw !== rest() || motion || drag?.active) turn()
    })
    bootLabel?.addEventListener('click', () => {
      if (!gpu || !active() || motion || drag || rest()) return
      const tip = pin.getBoundingClientRect()
      press.start(gpu.hit({ clientX: tip.left + tip.width / 2, clientY: tip.top + tip.height / 2 }))
      press.release(false)
    })
    node.addEventListener('pointerdown', event => {
      if (event.target === bootLabel) return
      if (!event.isPrimary || event.button || !gpu || !active()) return
      if (!motion) press.start(gpu.hit(event))
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        time: event.timeStamp, speed: 0, active: false,
      }
    })
    node.addEventListener('dragstart', event => {
      if (drag) event.preventDefault()
    })
    node.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return
      const x = event.clientX - drag.x, y = event.clientY - drag.y
      if (!drag.active) {
        if (Math.max(Math.abs(x), Math.abs(y)) < 6) return
        press.release(true)
        drag.active = true
        drag.angle = yaw
        drag.pitch = pitch
        drag.bounds = node.getBoundingClientRect()
        motion = null
        mix = 1
        node.setPointerCapture(event.pointerId)
        moving(true)
      }
      const next = drag.angle + x / drag.bounds.width * tau
      const elapsed = event.timeStamp - drag.time
      if (elapsed > 0) drag.speed = (next - yaw) / elapsed
      drag.time = event.timeStamp
      yaw = next
      pitch = Math.max(-0.4, Math.min(0.4, drag.pitch + y / drag.bounds.height * 1.5))
      roll = -Math.sin(yaw) * 0.07
      lift = Math.abs(Math.sin(yaw)) * 0.65
      request()
    })
    function release(event) {
      if (event.pointerId !== drag?.id) return
      press.release(event.type !== 'pointerup')
      if (drag.active) {
        if (event.type !== 'pointerup' || event.timeStamp - drag.time > 80) drag.speed = 0
        const coast = Math.max(-1.1, Math.min(1.1, drag.speed * 100))
        if (event.type === 'pointerup' && Math.cos(yaw + coast - rest()) < 0) {
          const button = flip || (rest() ? screen : back)
          button.click()
        } else turn()
      }
      drag = null
    }

    node.addEventListener('pointerup', release)
    node.addEventListener('pointercancel', release)
    // On touch the original child loses its implicit capture when the stage takes over.
    node.addEventListener('lostpointercapture', event => {
      if (event.target === node) release(event)
    })
    node.addEventListener('pointerleave', event => {
      hover = false
      if (!drag?.active) release(event)
    })
  }

  stage(preview || document.querySelector('.hero .stage'), 'one', ['assets/one-face.webp?v=2', 'assets/one-rear.webp?v=3'])
  if (preview) return
  stage(document.querySelector('#token2 .stage'), 'token2', ['assets/token2-face.webp', 'assets/token2-rear.webp'])
  stage(document.querySelector('.display-views'), 'lcd', ['assets/lcd-rear.webp?v=2'])
})()
