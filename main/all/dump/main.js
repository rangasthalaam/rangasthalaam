// Form handling
function initForms() {
    const loginForm = document.querySelector('.login-form');
    const registerForm = document.querySelector('.register-form');
    const registerLink = document.getElementById('register-link');
    const loginLink = document.getElementById('login-link');

    if (!loginForm || !registerForm || !registerLink || !loginLink) {
        console.error('Required form elements not found');
        return;
    }

    function showRegisterForm(e) {
        e.preventDefault();
        loginForm.style.display = 'none';
        registerForm.style.display = 'flex';
    }

    function showLoginForm(e) {
        e.preventDefault();
        registerForm.style.display = 'none';
        loginForm.style.display = 'flex';
    }

    // Add event listeners
    registerLink.addEventListener('click', showRegisterForm);
    loginLink.addEventListener('click', showLoginForm);

    // Cleanup function
    return function cleanup() {
        registerLink.removeEventListener('click', showRegisterForm);
        loginLink.removeEventListener('click', showLoginForm);
    };
}

// WebGL Animation Background
function initWebGLBackground() {
    const canvas = document.getElementById('canvas');
    if (!canvas) {
        console.error('Canvas element not found');
        return null;
    }

    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) {
        console.error('WebGL2 not supported or initialization failed');
        // Fallback to WebGL1 if needed
        // gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        return null;
    }

    let resizeTimeout;
    function resizeCanvasToDisplaySize(canvas) {
        if (!canvas) return;
        
        const displayWidth = window.innerWidth;
        const displayHeight = window.innerHeight;
        const dpr = window.devicePixelRatio || 1;
        
        const width = Math.floor(displayWidth * dpr);
        const height = Math.floor(displayHeight * dpr);

        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            canvas.style.width = `${displayWidth}px`;
            canvas.style.height = `${displayHeight}px`;
            return true;
        }
        return false;
    }

    const vertexShaderSource = `
      attribute vec2 aPosition;
      void main() {
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;

    const fragmentShaderSource = `
      precision highp float;

      uniform float iTime;
      uniform vec2 iResolution;

      void main() {
        vec2 uv = (gl_FragCoord.xy * 5.5 - iResolution.xy) / iResolution.y;
        vec2 uv0 = uv;
        vec3 finalColor = vec3(0.0); // Start with black

        for (float i = 0.0; i < 1.0; i++) {
          uv = uv * 7.0 - 0.9;
          float d = length(uv) * exp(-length(uv0));
          vec3 col = vec3(0.09, 0.02, 0.20) + // Use the color #090220
                     vec3(0.09, 0.02, 0.20) * cos(1.2 * (vec3(1.0) * (length(uv0) + i * 0.4 + iTime * 0.2) + vec3(0.263, 0.416, 0.557)));

          d = sin(d * 6.0 + iTime * 0.1) / 10.0;
          d = abs(d);

          d = pow(0.00000001 / d, 0.04);

          finalColor += col * d;
        }

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

    function createShader(gl, type, source) {
        const shader = gl.createShader(type);
        if (!shader) {
            console.error('Unable to create shader');
            return null;
        }
        
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compile error:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        
        return shader;
    }

    function createProgram(gl, vertexShader, fragmentShader) {
        if (!vertexShader || !fragmentShader) {
            console.error('Missing shaders for program creation');
            return null;
        }
        
        const program = gl.createProgram();
        if (!program) {
            console.error('Unable to create program');
            return null;
        }
        
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('Program link error:', gl.getProgramInfoLog(program));
            gl.deleteProgram(program);
            return null;
        }
        
        return program;
    }

    // Compile shaders and create program
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
    const program = createProgram(gl, vertexShader, fragmentShader);

    // Look up attribute and uniform locations
    const positionAttributeLocation = gl.getAttribLocation(program, "aPosition");
    const iTimeUniformLocation = gl.getUniformLocation(program, "iTime");
    const iResolutionUniformLocation = gl.getUniformLocation(program, "iResolution");

    // Create a buffer for the positions
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);

    // Full-screen quad
    const positions = [
        -1.0, -1.0,
         1.0, -1.0,
        -1.0,  1.0,
        -1.0,  1.0,
         1.0, -1.0,
         1.0,  1.0,
    ];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    // Set up the vertex array
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(positionAttributeLocation);
    gl.vertexAttribPointer(positionAttributeLocation, 2, gl.FLOAT, false, 0, 0);

    function render(time) {
        resizeCanvasToDisplaySize(gl.canvas);

        gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(program);
        gl.bindVertexArray(vao);

        // Convert time from milliseconds to seconds
        let seconds = time * 0.001;

        // Set uniforms
        gl.uniform1f(iTimeUniformLocation, seconds);
        gl.uniform2f(iResolutionUniformLocation, gl.canvas.width, gl.canvas.height);

        // Draw
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // Loop the animation
        requestAnimationFrame(render);
    }

    // Handle window resize with debounce
    function handleResize() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            if (resizeCanvasToDisplaySize(canvas)) {
                gl.viewport(0, 0, canvas.width, canvas.height);
            }
        }, 100);
    }

    // Initial setup
    resizeCanvasToDisplaySize(canvas);
    
    // Start the animation loop
    let animationId;
    function startAnimation() {
        let lastTime = 0;
        
        function render(time) {
            const deltaTime = time - lastTime;
            lastTime = time;
            
            gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(program);
            gl.bindVertexArray(vao);
            
            // Convert time from milliseconds to seconds
            const seconds = time * 0.001;
            
            // Set uniforms
            gl.uniform1f(iTimeUniformLocation, seconds);
            gl.uniform2f(iResolutionUniformLocation, gl.canvas.width, gl.canvas.height);
            
            // Draw
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            
            // Continue animation loop
            animationId = requestAnimationFrame(render);
        }
        
        animationId = requestAnimationFrame(render);
    }
    
    // Start the animation
    startAnimation();
    
    // Add event listeners
    window.addEventListener('resize', handleResize, { passive: true });
    
    // Cleanup function
    return function cleanup() {
        cancelAnimationFrame(animationId);
        window.removeEventListener('resize', handleResize);
        
        // Clean up WebGL resources
        if (gl) {
            gl.deleteBuffer(positionBuffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program);
            gl.deleteShader(vertexShader);
            gl.deleteShader(fragmentShader);
        }
    };
}

// Initialize everything when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const cleanupForms = initForms();
    const cleanupWebGL = initWebGLBackground();
    
    // Handle page unload
    window.addEventListener('beforeunload', () => {
        if (cleanupForms) cleanupForms();
        if (cleanupWebGL) cleanupWebGL();
    });
});
