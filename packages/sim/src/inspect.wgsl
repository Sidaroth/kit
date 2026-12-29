// A single workgroup finds the closest screen hit. A direct ID bypasses the search.
struct Request {
    size: vec2u,
    id: u32,
    radius: f32,
    pointer: vec2f,
    visibleMin: vec2f,
    visibleMax: vec2f,
    world: vec2f,
}

struct Agent {
    position: vec2f,
    heading: f32,
    randomState: u32,
}

@group(0) @binding(0) var<uniform> request: Request;
@group(0) @binding(1) var<storage, read> agents: array<Agent>;
@group(0) @binding(2) var<storage, read> history: array<vec4f>;
@group(0) @binding(3) var<storage, read> previous: array<f32>;
@group(0) @binding(4) var<storage, read> current: array<f32>;
@group(0) @binding(5) var<storage, read> deposits: array<u32>;
@group(0) @binding(6) var<storage, read_write> result: array<vec4f>;

const miss = 0xffffffffu;
var<workgroup> distances: array<f32, 128>;
var<workgroup> candidates: array<u32, 128>;

fn consider(lane: u32, id: u32, distanceSquared: f32) {
    if (distanceSquared < distances[lane] ||
        (distanceSquared == distances[lane] && id < candidates[lane])) {
        distances[lane] = distanceSquared;
        candidates[lane] = id;
    }
}

@compute @workgroup_size(128)
fn inspect(@builtin(local_invocation_index) lane: u32) {
    if (request.id == miss) {
        candidates[lane] = miss;
        distances[lane] = request.radius * request.radius;
        for (var i = lane; i < arrayLength(&agents); i += 128u) {
            // A nearby agent beyond the camera edge must not win a visible hit.
            let position = agents[i].position;
            if (any(position < request.visibleMin) || any(position >= request.visibleMax)) { continue; }
            let delta = position - request.pointer;
            consider(lane, i, dot(delta, delta));
        }
        workgroupBarrier();
        for (var halfSize = 64u; halfSize > 0u; halfSize /= 2u) {
            if (lane < halfSize) {
                consider(lane, candidates[lane + halfSize], distances[lane + halfSize]);
            }
            workgroupBarrier();
        }
    }

    if (lane != 0u) { return; }
    let id = select(request.id, candidates[0], request.id == miss);
    result[0] = vec4f(-1.0);
    if (id == miss) { return; }

    let agent = agents[id];
    let scaled = agent.position * vec2f(request.size) / request.world;
    let cell = min(vec2u(scaled), request.size - vec2u(1));
    let index = cell.y * request.size.x + cell.x;
    result[0] = vec4f(f32(id), agent.position, agent.heading);
    for (var i = 0u; i < 4u; i++) {
        result[i + 1u] = history[id * 4u + i];
    }
    result[5] = vec4f(previous[index], current[index], f32(deposits[index]), f32(agent.randomState >> 31u));

    // Keep the nine actual inputs to the Classic mean for the selected destination.
    let size = vec2i(request.size);
    for (var i = 0; i < 9; i++) {
        let neighbour = (vec2i(cell) + vec2i(i % 3, i / 3) - 1 + size) % size;
        let key = neighbour.y * size.x + neighbour.x;
        result[6 + i] = vec4f(previous[key], f32(deposits[key]), vec2f(neighbour));
    }
}
