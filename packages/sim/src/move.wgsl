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
}

@group(0) @binding(0) var<uniform> settings: Settings;
@group(0) @binding(1) var<storage, read_write> agents: array<Agent>;
@group(0) @binding(2) var<storage, read> field: array<f32>;
@group(0) @binding(3) var<storage, read_write> deposits: array<atomic<u32>>;

fn direction(angle: f32) -> vec2f {
    return vec2f(cos(angle), sin(angle));
}

fn wrap(position: vec2f) -> vec2f {
    let extent = vec2f(settings.size);
    return position - floor(position / extent) * extent;
}

fn indexOf(position: vec2f) -> u32 {
    let cell = vec2u(wrap(position)) % settings.size;
    return cell.y * settings.size.x + cell.x;
}

fn sense(agent: Agent, offset: f32) -> f32 {
    let sensor = agent.position + direction(agent.heading + offset) * settings.range;
    return field[indexOf(sensor)];
}

@compute @workgroup_size(128)
fn moveAgent(@builtin(global_invocation_id) id: vec3u) {
    if (id.x >= arrayLength(&agents)) { return; }
    var agent = agents[id.x];

    // In screen coordinates increasing angles turn clockwise.
    let left = sense(agent, -settings.sensorAngle);
    let forward = sense(agent, 0.0);
    let right = sense(agent, settings.sensorAngle);

    if (forward < max(left, right)) {
        agent.randomState = agent.randomState * 1664525u + 1013904223u;
        let turnRight = right > left || (right == left && agent.randomState >= 0x80000000u);
        agent.heading += select(-settings.turn, settings.turn, turnRight);
    }

    agent.position = wrap(agent.position + direction(agent.heading) * settings.stride);
    agents[id.x] = agent;

    // Several agents can arrive together. Never modify the field being sensed.
    atomicAdd(&deposits[indexOf(agent.position)], 1u);
}
