"""Extract the reviewed archive into an ignored, local-only search index."""

import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import posixpath
from xml.etree import ElementTree
from zipfile import ZipFile

from pypdf import PdfReader


ARCHIVE = Path(__file__).resolve().parents[1] / '.local' / 'ATRE_DOCUMENTS_2026-12-02'
WORD = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
SLIDE = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
PRESENTATION = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
OFFICE_REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'


class HtmlText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skipped = set()
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag in {'head', 'script', 'style', 'template', 'svg', 'noscript'}:
            self.skipped.add(tag)

    def handle_endtag(self, tag):
        self.skipped.discard(tag)

    def handle_data(self, data):
        if not self.skipped and data.strip():
            self.text.append(data.strip())


def paragraphs(zipfile, part, namespace):
    root = ElementTree.fromstring(zipfile.read(part))
    return [''.join(node.text or '' for node in paragraph.iter(namespace + 't')).strip()
            for paragraph in root.iter(namespace + 'p')]


def extract(file):
    match file.suffix.lower():
        case '.pdf':
            for index, page in enumerate(PdfReader(file).pages, 1):
                yield index, page.extract_text()
        case '.docx':
            with ZipFile(file) as package:
                yield None, '\n'.join(paragraphs(package, 'word/document.xml', WORD))
        case '.pptx':
            with ZipFile(file) as package:
                presentation = ElementTree.fromstring(package.read('ppt/presentation.xml'))
                rels = ElementTree.fromstring(package.read('ppt/_rels/presentation.xml.rels'))
                slides = {rel.get('Id'): posixpath.normpath(posixpath.join('ppt', rel.get('Target'))).lstrip('/')
                          for rel in rels if rel.get('Type', '').endswith('/slide')}
                for index, slide in enumerate(presentation.iter(PRESENTATION + 'sldId'), 1):
                    yield index, '\n'.join(paragraphs(package, slides[slide.get(OFFICE_REL + 'id')], SLIDE))
        case '.html':
            contents = file.read_bytes()
            try:
                text = contents.decode('utf-8-sig')
            except UnicodeDecodeError:
                text = contents.decode('cp1251')
            parser = HtmlText()
            parser.feed(text)
            yield None, '\n'.join(parser.text)
        case _:
            raise ValueError(f'Unsupported source: {file.name}')


def main():
    manifest = ARCHIVE / 'SHA256SUMS.txt'
    target = ARCHIVE / 'assistant-index.json'
    documents = []
    for line in manifest.read_text(encoding='utf-8-sig').splitlines():
        expected, relative = line.split('  ', 1)
        file = (ARCHIVE / relative).resolve(strict=True)
        if not file.is_relative_to(ARCHIVE.resolve()) or hashlib.sha256(file.read_bytes()).hexdigest() != expected:
            raise ValueError(f'Source failed validation: {relative}')
        blocks = []
        for locator, text in extract(file):
            words = (text or '').split()
            for start in range(0, len(words), 60):
                excerpt = ' '.join(words[start:start + 84])
                if len(excerpt) >= 30:
                    blocks.append({'locator': locator, 'text': excerpt})
                if start + 84 >= len(words):
                    break
        documents.append({'path': relative, 'sha256': expected, 'blocks': blocks})
        print(f'{file.name[:2]} {file.suffix}: {len(blocks)} фрагментов')
    temporary = target.with_suffix('.tmp')
    temporary.write_text(json.dumps({'version': 1, 'documents': documents}, ensure_ascii=False), encoding='utf-8')
    temporary.replace(target)


if __name__ == '__main__':
    main()
