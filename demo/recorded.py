# GPT-6 Codex · API 키를 읽지 않고 로컬에서 저장된 공개 검토와 수습 체험을 연다.
"""Run with python -X utf8 -B demo/recorded.py --open."""
from pathlib import Path
import argparse
import sys
import webbrowser

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import admission
import case_desk
import judge
import serve
from access import Rejected


class Records:
    # These are the model labels on the two archived roles. There is no model client.
    names = {'basis': admission.SONNET, 'counter': admission.HAIKU}


class ReviewArchive(judge.Judging):
    recorded_only = True

    def __init__(self):
        super().__init__(Records(), daily=0)
        self.desk = case_desk.Desk(self.registry, True)

    def info(self, row):
        return dict(super().info(row), recordedOnly=True, reviewAccess='archive',
                    draftProviders=[], inbox=None, remaining=0)

    def submit(self, row, body, local=False):
        raise Rejected(403, '저장된 검토 전용입니다. 새 공시를 분석하려면 실시간 실행판을 여세요.')


def start(port=0):
    server = serve.ReviewServer(('127.0.0.1', port), judge.Web)
    server.app = ReviewArchive()
    return server


def main():
    cli = argparse.ArgumentParser(description='AI 심의관 공개 기록 재생')
    cli.add_argument('--open', action='store_true')
    cli.add_argument('--port', type=int, default=0)
    args = cli.parse_args()
    with start(args.port) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print('저장된 검토 전용 · 시연 코드 381624 · 종료 Ctrl+C', url, flush=True)
        if args.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.app.review_queue.shutdown(wait=True, cancel_futures=True)


if __name__ == '__main__':
    main()

