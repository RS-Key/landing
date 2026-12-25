// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

// The still renders double as projective textures. The same transform places
// the mesh and the ends of the callout lines on the moving components.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (location.protocol === 'file:' || navigator.connection?.saveData ||
      !window.IntersectionObserver || !window.ResizeObserver ||
      !window.DecompressionStream || !window.WebGL2RenderingContext) return

  const vertex = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec4 paint;
    uniform mat3 cameraA, cameraB;
    uniform vec3 lensA, lensB;
    uniform vec2 framing;
    uniform mat4 orientation;
    out vec3 local, eye, uvA, uvB;
    out vec4 base;

    vec3 project(vec3 p, vec3 lens) {
      float w = lens.x - p.z;
      return vec3(0.5 * w + vec2(1., -1.) * p.xy * lens.yz, w);
    }

    void main() {
      local = position / 500.0;
      base = paint;
      uvA = project(cameraA * local, lensA);
      uvB = project(cameraB * local, lensB);
      vec3 p = mat3(orientation) * local;
      eye = p;
      float w = lensA.x - p.z;
      vec2 xy = p.xy * lensA.yz * (2. * framing.y);
      gl_Position = vec4(xy.x, xy.y + framing.x * w, -p.z * 3., w);
    }`
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D front, back, panel, previous;
    uniform float fade;
    uniform float facing;
    in vec3 local, eye, uvA, uvB;
    in vec4 base;
    out vec4 color;

    void main() {
      vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
      vec3 objectNormal = normalize(cross(dFdx(local), dFdy(local)));
      float plane = smoothstep(.48, .96, abs(objectNormal.z));
      bool rear = (plane > .5 ? local.z : facing) < 0.;
      vec4 printColor = rear ? textureProj(back, uvB, -.35) : textureProj(front, uvA, -.35);
      vec3 key = normalize(vec3(-0.45, 0.68, 0.8));
      float side = max(0., dot(n, key));
      vec3 edge = base.rgb * (0.62 + 0.53 * side) + vec3(0.19) * pow(side, 10.);
      float wall = smoothstep(.68, .99, abs(facing)) * .8;
      float face = max(plane, wall) * smoothstep(.1, .98, printColor.a);
      vec3 surface = printColor.rgb * (0.95 + 0.07 * side);
      vec3 reflected = reflect(normalize(vec3(eye.xy / 150., -1.)), n);
      float glint = pow(max(0., dot(reflected, normalize(vec3(-.72,.24,.8)))), 25.);
      float stripe = 1. - smoothstep(.015, .18, abs(reflected.x - .42 * reflected.y + .91));
      float fresnel = 1. - max(n.z, 0.);
      float sheen = (.095 * glint + .12 * stripe) * max(reflected.z, 0.) + .085 * fresnel * fresnel;
      vec3 finish = mix(edge, surface, face);
      if (base.a > .5) {
        vec3 current = texture(panel, base.xy).rgb;
        finish = fade < 1. ? mix(texture(previous, base.xy).rgb, current, fade) : current;
        sheen *= .6;
      }
      color = vec4(finish + vec3(.9,.95,1.) * sheen, 1.);
    }`

  function renderer(canvas, data, images, boardSurface) {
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
    const facing = uniform('facing')
    const fade = uniform('fade')
    const panel = uniform('panel')
    const previous = uniform('previous')
    gl.uniform1i(uniform('back'), 1)
    // Two Blender cameras (rotation, distance, focal scales), then indexed millimetre geometry.
    for (const [offset, side] of [[0, 'A'], [48, 'B']]) {
      gl.uniformMatrix3fv(uniform(`camera${side}`), false, new Float32Array(data, offset, 9))
      gl.uniform3fv(uniform(`lens${side}`), new Float32Array(data, offset + 36, 3))
    }
    const bytes = new DataView(data).getUint32(96, true) * 10
    const indices = new Uint16Array(data, 100 + bytes)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 100, bytes), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0)
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 10, 6)
    gl.enableVertexAttribArray(0)
    gl.enableVertexAttribArray(1)

    // Keep the full renders for zoom. The LCD pixels get their own native-resolution textures.
    const textures = images.map(() => gl.createTexture())
    function upload(image, i) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, textures[i])
      const width = i === 0 && textures.length > 2 ? 600 : 960
      if (image.naturalWidth > width) {
        const level = document.createElement('canvas')
        level.width = width
        level.height = width * image.naturalHeight / image.naturalWidth
        level.getContext('2d').drawImage(image, 0, 0, level.width, level.height)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, level)
        level.width = 0
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    images.forEach(upload)
    const surface = boardSurface(canvas, data, indices)
    let view, offset, zoom
    return {
      hit: event => surface(event, view, offset, zoom),
      updateDisplay(front, panels) {
        upload(front, 0)
        panels.forEach((image, i) => { upload(image, i + 2) })
      },
      select(from, to) {
        gl.uniform1i(previous, 2 + from)
        gl.uniform1i(panel, 2 + to)
      },
      draw(matrix, yaw, lift, scale, mix) {
        view = matrix
        offset = lift
        zoom = scale
        gl.uniform1f(fade, mix)
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.uniform2f(framing, lift, scale)
        gl.uniformMatrix4fv(orientation, false, matrix.toFloat32Array())
        gl.uniform1f(facing, Math.cos(yaw))
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
      },
    }
  }

  const tau = 2 * Math.PI
  const degrees = 360 / tau

  function boardLabels(node, data) {
    const [a, b, c, d, e, f, g, h, i, distance, fx, fy] = new Float32Array(data, 0, 12)
    const camera = new DOMMatrix([a, b, c, 0, d, e, f, 0, g, h, i, 0, 0, 0, 0, 1])
    const sides = [...node.querySelectorAll('.labels svg')].map(svg => {
      const { width, height } = svg.viewBox.baseVal
      return [...svg.querySelectorAll('circle')].map(circle => {
        const point = new DOMPoint(...circle.dataset.point.split(' ').map(Number))
        const line = circle.previousElementSibling.points
        const tip = line.getItem(0), joint = line.getItem(1)
        const vertical = tip.x === joint.x, horizontal = tip.y === joint.y
        return (matrix, lift, scale) => {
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
      place(matrix, lift, rear, scale = 1) {
        for (const pin of sides[rear ? 1 : 0]) pin(matrix, lift, scale)
      },
    }
  }

  async function load(name) {
    const response = await fetch(`assets/${name}.mesh`, { priority: 'low' })
    if (!response.ok) throw new Error('Model unavailable')
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }

  function stage(node, lcd) {
    const figure = node.closest('figure')
    const flip = figure.querySelector('.flip')
    const back = figure.querySelector('[aria-controls="display-back"]')
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    const screens = [...figure.querySelectorAll('[data-panel]')]
    let screen = screens[0]
    const rest = () => (flip || back).getAttribute('aria-pressed') === 'true' ? Math.PI : 0
    const front = node.querySelector('img')
    const rear = node.querySelector(lcd ? '#display-back' : '.model img:last-child')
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

    const active = () => visible && !document.hidden && !viewer.open && !reduced.matches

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
      if (callouts && !motion && !drag?.active) callouts.place(matrix, bob, yaw !== 0, scale)
      gpu.draw(matrix, yaw, bob + lift * (lcd ? 0.025 : 0.045), scale, mix)
    }

    function settle() {
      motion = null
      yaw = rest()
      pitch = roll = lift = 0
      mix = 1
      node.classList.remove('moving')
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
      node.classList.add('moving')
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
      gpu = setup = null
      canvas.remove()
      node.classList.remove('moving', 'interactive')
    }
    canvas.addEventListener('webglcontextlost', fallback)

    function enter() {
      if (started) return
      started = true
      // Hidden faces may still be waiting for the browser's lazy loading threshold.
      front.loading = 'eager'
      rear.loading = 'eager'
      setup = Promise.all([load(lcd ? 'lcd' : 'one'), import('./press.js'), rear.decode()])
      refresh()
    }

    // A theme switch can interrupt decode(), even midway through the first load.
    async function refresh() {
      if (!setup && !gpu) return
      const current = ++revision
      try {
        const dark = document.documentElement.dataset.theme === 'dark'
        const panels = screens.map(button => {
          const image = new Image()
          image.src = dark ? button.dataset.panelDark : button.dataset.panel
          return image
        })
        const [initial] = await Promise.all([setup, front.decode(), ...panels.map(img => img.decode())])
        if (current !== revision) return
        if (!initial) {
          if (gpu) {
            gpu.updateDisplay(front, panels)
            paint()
          }
          return
        }
        setup = null
        const [model, { boardSurface, boardPress }] = initial
        if (document.hidden || reduced.matches) {
          started = false
          return
        }
        gpu = renderer(canvas, model, [front, rear, ...panels], boardSurface)
        if (!gpu) return
        press = boardPress()
        if (lcd) gpu.select(0, screens.indexOf(screen))
        else callouts = boardLabels(node, model)
        node.prepend(canvas)
        node.classList.add('interactive')
        measure()
        yaw = rest()
        paint()
        request()
      } catch {
        // The linked stills and the CSS flip also work offline and without WebGL.
        if (current === revision) fallback()
      }
    }

    function update() {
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
    new MutationObserver(update).observe(viewer, { attributes: true, attributeFilter: ['open'] })
    new ResizeObserver(() => {
      if (gpu && measure()) paint()
    }).observe(node)
    node.addEventListener('pointerenter', event => { hover = event.pointerType === 'mouse' })

    flip?.addEventListener('click', () => turn())
    figure.querySelector('.modes')?.addEventListener('click', event => {
      const button = event.target.closest('button')
      if (!button) return
      if (button !== back && button !== screen) {
        gpu?.select(screens.indexOf(screen), screens.indexOf(button))
        screen = button
        if (yaw === 0) return turn(true)
      }
      if (yaw !== rest() || motion || drag?.active) turn()
    })
    node.addEventListener('pointerdown', event => {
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
        if (Math.abs(x) < 6 && (event.pointerType !== 'mouse' || Math.abs(y) < 6)) return
        press.release(true)
        drag.active = true
        drag.angle = yaw
        drag.pitch = pitch
        drag.bounds = node.getBoundingClientRect()
        motion = null
        mix = 1
        node.setPointerCapture(event.pointerId)
        node.classList.add('moving')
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
        if (Math.cos(yaw + coast - rest()) < 0) {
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

  stage(document.querySelector('.stage'), false)
  stage(document.querySelector('.display-views'), true)
})()
