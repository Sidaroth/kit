@group(0) @binding(0) var<storage, read> field: array<f32>;
@group(0) @binding(1) var<uniform> size: vec2u;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
    let corners = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
    return vec4f(corners[i], 0, 1);
}

@fragment fn fragment(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
    let cell = vec2u(pixel.xy);
    let density = field[cell.y * size.x + cell.x];
    let intensity = 1.0 - exp(-density * 0.38);
    let base = mix(vec3f(0.016, 0.039, 0.05), vec3f(0.15, 0.8, 0.72), sqrt(intensity));
    return vec4f(mix(base, vec3f(1, 0.93, 0.68), intensity * intensity), 1);
}
