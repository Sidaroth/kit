struct Agent {
    position: vec2f,
    heading: f32,
    randomState: u32,
}

struct Settings {
    size: vec2u,
    range: f32,
    sensorAngle: f32,
    turn: f32,
    stride: f32,
    world: vec2f,
}

@group(0) @binding(0) var<uniform> settings: Settings;
@group(0) @binding(1) var<storage, read_write> agents: array<Agent>;
@group(0) @binding(2) var<storage, read> field: array<f32>;
@group(0) @binding(3) var<storage, read_write> deposits: array<atomic<u32>>;

// A one-element placeholder disables history for consumers that only need the field.
// Four vec4s per agent preserve the exact samples even after paused settings edits.
@group(0) @binding(4) var<storage, read_write> history: array<vec4f>;

fn direction(angle: f32) -> vec2f {
    return vec2f(cos(angle), sin(angle));
}

fn wrap(position: vec2f) -> vec2f {
    let extent = settings.world;
    return position - floor(position / extent) * extent;
}

fn indexOf(position: vec2f) -> u32 {
    // Travel and sensing stay in world units until a field access.
    let scaled = wrap(position) * vec2f(settings.size) / settings.world;
    let cell = min(vec2u(scaled), settings.size - vec2u(1));
    return cell.y * settings.size.x + cell.x;
}

fn sense(agent: Agent, offset: f32) -> vec4f {
    let sensor = agent.position + direction(agent.heading + offset) * settings.range;
    let index = indexOf(sensor);
    // Store the sampled cell column separately. The row follows from the
    // wrapped Y coordinate without rounding a large linear index to f32.
    return vec4f(wrap(sensor), field[index], f32(index % settings.size.x));
}

@compute @workgroup_size(128)
fn moveAgent(@builtin(global_invocation_id) id: vec3u) {
    if (id.x >= arrayLength(&agents)) { return; }
    var agent = agents[id.x];

    // In screen coordinates increasing angles turn clockwise.
    let left = sense(agent, -settings.sensorAngle);
    let forward = sense(agent, 0.0);
    let right = sense(agent, settings.sensorAngle);

    let original = agent;
    var choice = 0.0;
    if (forward.z < max(left.z, right.z)) {
        agent.randomState = agent.randomState * 1664525u + 1013904223u;
        let turnRight = right.z > left.z || (right.z == left.z && agent.randomState >= 0x80000000u);
        choice = select(-1.0, 1.0, turnRight);
        agent.heading += choice * settings.turn;
    }

    agent.position = wrap(agent.position + direction(agent.heading) * settings.stride);
    agents[id.x] = agent;

    let base = id.x * 4u;
    if (base + 3u < arrayLength(&history)) {
        history[base] = vec4f(original.position, original.heading, choice);
        history[base + 1u] = left;
        history[base + 2u] = forward;
        history[base + 3u] = right;
    }

    // Several agents can arrive together. Never modify the field being sensed.
    atomicAdd(&deposits[indexOf(agent.position)], 1u);
}
