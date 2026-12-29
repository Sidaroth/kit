struct View {
    size: vec2u,
    mode: u32,
    grid: u32,
}
@group(0) @binding(0) var<storage, read> field: array<f32>;
@group(0) @binding(1) var<uniform> view: View;
@group(0) @binding(2) var<storage, read> counts: array<u32>;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
    let corners = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
    return vec4f(corners[i], 0, 1);
}

@fragment fn fragment(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
    let cell = vec2u(pixel.xy);
    let index = cell.y * view.size.x + cell.x;
    var density = field[index];
    if (view.mode == 1u) {
        density = f32(counts[index]) * 2.0;
    }
    if (view.mode == 2u) {
        // One deposit per agent. Sum a periodic 5 × 5 window around the pixel.
        density = 0.0;
        let size = vec2i(view.size);
        for (var y = -2; y <= 2; y++) {
            for (var x = -2; x <= 2; x++) {
                let sampleCell = (vec2i(cell) + vec2i(x,y) + size) % size;
                density += f32(counts[sampleCell.y * size.x + sampleCell.x]) / 8.0;
            }
        }
    }
    let intensity = 1.0 - exp(-density * 0.38);
    let base = mix(vec3f(0.016, 0.039, 0.05), vec3f(0.15, 0.8, 0.72), sqrt(intensity));
    var colour = mix(base, vec3f(1, 0.93, 0.68), intensity * intensity);
    if (view.grid != 0u && any(cell % 32u == vec2u(0))) {
        colour = mix(colour,vec3f(0.67,0.79,0.92),0.28);
    }
    return vec4f(colour, 1);
}

// The instance rate vertex buffer advances by 64 agent records.
@vertex fn marker(@builtin(vertex_index) i: u32, @location(0) position: vec2f,
                  @location(1) angle: f32) -> @builtin(position) vec4f {
    let shape = array(vec2f(5,0),vec2f(-3,-2),vec2f(-3,2));
    let forward = vec2f(cos(angle),sin(angle));
    let delta = forward * shape[i].x + vec2f(-forward.y,forward.x) * shape[i].y;
    let point = (position + delta) / vec2f(view.size) * 2.0 - 1.0;
    return vec4f(point.x, -point.y, 0, 1);
}

@fragment fn markerColour() -> @location(0) vec4f {
    return vec4f(1.0,0.55,0.35,1);
}
