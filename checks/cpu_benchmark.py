"""Hardware-specific synthetic benchmark. Run inside the isolated ML service."""
from itertools import product
import json
import math
import os
import platform
from statistics import median
from time import perf_counter_ns
from unittest.mock import patch


def probes():
    requests = [
        'The shipment arrived damaged.',
        'My parcel is missing.',
        'Can I change my delivery address?',
        'How can I track my order?',
        'My package was delayed.',
        'The courier went to the wrong address.',
    ]
    context = [
        'I paid for express service.',
        'The confirmation email never came.',
        'This was a gift for a colleague.',
        'I placed the order yesterday.',
        'The app still shows it as processing.',
        'I need a written update for my office.',
    ]
    return list(product(requests, context))


def stats(values):
    if len(values) < 30:
        raise ValueError('At least 30 samples required')
    return dict(n=len(values), median_ms=round(median(values), 2),
                p95_ms=round(sorted(values)[math.ceil(.95*len(values))-1], 2))


def run():
    import api
    if not api.classifier or str(api.classifier.device) != 'cpu':
        raise RuntimeError('DistilBERT CPU pipeline required')
    url = os.environ['OLLAMA_URL']
    model = os.getenv('OLLAMA_MODEL', 'qwen3:4b')
    post = api.httpx.post
    pipeline = api.classifier
    bert, qwen = [], []

    def classify(*args, **kwargs):
        start = perf_counter_ns()
        answer = pipeline(*args, **kwargs)
        bert.append((perf_counter_ns()-start)/1e6)
        return answer

    def predict(*args, **kwargs):
        kwargs['json']['options']['num_gpu'] = 0
        start = perf_counter_ns()
        result = post(*args, **kwargs)
        qwen.append((perf_counter_ns()-start)/1e6)
        return result

    def check_cpu():
        models = api.httpx.get(url+'/api/ps').json()['models']
        if not any(m['name'] == model and m.get('size_vram') == 0 for m in models):
            raise RuntimeError('Cannot verify zero Ollama VRAM allocation')

    with patch.object(api, 'classifier', classify), patch.object(api.httpx, 'post', predict):
        api.predict(api.Ticket(title='Shipping status', description='Where is my order?'))
        check_cpu()
        bert.clear()
        qwen.clear()
        for title, message in probes():
            result = api.predict(api.Ticket(title=title, description=message))
            if result['provider'] != 'qwen-review':
                raise RuntimeError('Expected both stages for each probe')
            check_cpu()
    if len(bert) != len(qwen) or len(qwen) != len(probes()):
        raise RuntimeError('Missing sample')
    print('CPU_TIMING', json.dumps(dict(arch=platform.machine(), omp=os.getenv('OMP_NUM_THREADS'),
          model=model, cpu_only=True, warmup_excluded=1, distilbert=stats(bert), ollama_http=stats(qwen))))


if __name__ == '__main__':
    run()
