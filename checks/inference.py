"""Time actual predict calls inside a separate ML container process."""
import json
import math
import os
import platform
from statistics import median
from time import perf_counter_ns
from unittest.mock import patch


def summary(values):
    ordered = sorted(values)
    if not ordered:
        raise ValueError('Missing measurements')
    return dict(n=len(ordered), median_ms=round(median(ordered), 2),
                p95_ms=round(ordered[math.ceil(.95 * len(ordered)) - 1], 2))


def run():
    import api
    from hybrid_check import cases
    if api.classifier is None or not os.environ.get('OLLAMA_URL'):
        raise RuntimeError('Both providers required')
    samples = {name: [] for name in ('distilbert', 'ollama', 'automatic_path', 'review_path')}

    def timed(fn, name):
        def wrapper(*args, **kwargs):
            start = perf_counter_ns()
            result = fn(*args, **kwargs)
            samples[name].append((perf_counter_ns() - start) / 1e6)
            return result
        return wrapper

    with patch.object(api, 'classifier', timed(api.classifier, 'distilbert')), \
         patch.object(api.httpx, 'post', timed(api.httpx.post, 'ollama')):
        for cycle in range(4):
            for _, title, description in cases:
                ticket = api.Ticket(title=title, description=description)
                start = perf_counter_ns()
                result = api.predict(ticket)
                elapsed = (perf_counter_ns() - start) / 1e6
                key = {'distilbert': 'automatic_path', 'qwen-review': 'review_path'}[result['provider']]
                samples[key].append(elapsed)
            if cycle == 0:
                for values in samples.values():
                    values.clear()
    if len(samples['distilbert']) != 3 * len(cases) or len(samples['ollama']) != len(samples['review_path']):
        raise RuntimeError('Incomplete measurements')
    models = api.httpx.get(os.environ['OLLAMA_URL'] + '/api/ps').json()['models']
    print('TIMING', json.dumps(dict(arch=platform.machine(), omp=os.getenv('OMP_NUM_THREADS'),
          models=[(m['name'], m.get('size_vram')) for m in models],
          metrics={name: summary(values) for name, values in samples.items()})))
    print('SAMPLES_MS', json.dumps(samples))


if __name__ == '__main__':
    run()
