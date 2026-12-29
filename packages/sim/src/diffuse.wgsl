struct FieldSettings {
    size: vec2u,
    retention: f32,
    deposit: f32,
}

@group(0) @binding(0) var<uniform> settings: FieldSettings;
@group(0) @binding(1) var<storage, read> previous: array<f32>;
@group(0) @binding(2) var<storage, read> deposits: array<u32>;
@group(0) @binding(3) var<storage, read_write> nextField: array<f32>;

@compute @workgroup_size(8, 8)
fn diffuse(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= settings.size)) { return; }
    let size = vec2i(settings.size);
    var total = 0.0;

    // Classic ordering. Include fresh deposits before averaging, then decay once.
    for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
            let cell = (vec2i(id.xy) + vec2i(x, y) + size) % size;
            let index = cell.y * size.x + cell.x;
            total += previous[index] + settings.deposit * f32(deposits[index]);
        }
    }

    nextField[id.y * settings.size.x + id.x] = total / 9.0 * settings.retention;
}
