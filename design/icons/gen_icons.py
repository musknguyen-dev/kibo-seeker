"""Paint Kibo's game-style icons with gflow (one session per batch of ~20 prompts, as in the other projects).

    python design/icons/gen_icons.py A        -> design/icons/raw/A/prompt_<k>_0.png
    python design/icons/gen_icons.py B
    python design/icons/gen_icons.py redo id1 id2   -> repaint single icons into raw/redo

Then `python design/icons/cut_icons.py` removes the white background and writes app/assets/icons/<id>.png.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')

STYLE = ('Cute premium 3D mobile game icon, a single chunky object, glossy soft toy-like materials with rounded bevelled '
         'shapes, rich but slightly muted jewel colours (deep violet, plum, warm gold, cream, teal accents), soft studio '
         'lighting with a gentle rim light, clean and readable at small size, like a cozy pet game UI icon. '
         'No text, no letters, no numbers unless asked, no frame, no badge background, no ground shadow. '
         'Centered with generous margin, isolated on a plain flat pure white background.')

ICONS = {
    'A': {
        'home': 'A cozy little cottage house with a rounded violet roof, a warm glowing round window and a small chimney.',
        'explore': 'A round golden compass with a violet face and a red and white needle, chunky and shiny.',
        'history': 'A rolled parchment scroll partly open, tied with a violet ribbon, with a small golden clock charm hanging from it.',
        'profile': 'A cute ID badge card with a rounded violet frame showing a simple cream silhouette of a small fluffy round creature, on a gold clip.',
        'swap': 'Two thick glossy curved arrows chasing each other in a circle, one violet and one gold, forming a loop.',
        'quests': 'A round archery target in cream and violet rings with a golden arrow stuck in the bullseye.',
        'rewards': 'A plump gift box wrapped in violet paper with a big glossy gold ribbon bow on top.',
        'ranks': 'A shiny golden trophy cup with two round handles and a small violet star gem on the front.',
        'benefits': 'A golden medal with a five-point star in the middle hanging from a short violet ribbon.',
        'scan': 'A rounded square scanner frame with four golden corner brackets around a small violet QR code pattern.',
        'bell': 'A chubby golden notification bell with a small violet bow on top and a round clapper.',
        'food': 'A cute round cream bowl full of tasty pet food kibble with a small heart-shaped cookie on top.',
        'xp': 'A glossy golden star gem with a soft violet glow inside, faceted like a jewel.',
        'bites': 'A round golden-brown cookie coin with a bite taken out of the top right and a few chocolate chips.',
        'send': 'A chunky paper airplane in violet and cream flying up to the right with a small motion swoosh.',
        'receive': 'A cream inbox tray with a thick glossy gold arrow pointing down into it.',
        'flame': 'A cute plump glossy streak flame, bright warm orange outside and golden yellow inside, a tiny violet base, like a cozy campfire flame.',
        'shield': 'A sturdy rounded shield in violet with a golden rim and a small cream check mark emblem.',
        'wallet': 'A plump violet leather wallet with a golden clasp, a couple of gold coins peeking out.',
        'lock': 'A chunky golden padlock with a rounded violet body and a small keyhole.',
    },
    'B': {
        'book': 'A small address book with a violet cover, a gold corner and a little cream bookmark ribbon.',
        'link': 'Two chunky interlocking chain links, one violet and one gold, glossy.',
        'finger': 'A glowing violet fingerprint symbol on a rounded cream button pad.',
        'clock': 'A round chunky alarm clock in violet with gold bells on top and a cream face with two hands.',
        'key': 'An old-style golden key with a round heart-shaped bow and a violet gem.',
        'sliders': 'Three short vertical slider tracks in cream with round knobs at different heights, violet, gold and teal.',
        'bolt': 'A plump glossy golden lightning bolt with a violet outline glow.',
        'globe': 'A small round globe on a golden stand with teal oceans and cream continents.',
        'coin': 'A stack of three shiny gold coins with a violet gem coin on top.',
        'moon': 'A cute crescent moon in pale gold with two tiny stars beside it.',
        'eye': 'A friendly cartoon eye with a violet iris and glossy highlight, rounded and soft.',
        'sound': 'A chunky violet speaker with gold sound waves coming out of it.',
        'evolve': 'A cream spotted egg cracking open with golden sparkles bursting out of the crack.',
        'heart': 'A plump glossy heart in rose pink with a cream highlight, like a jelly candy.',
        'refund': 'A gold coin with a curved violet arrow circling back around it.',
        'help': 'A round violet speech bubble with a cream question mark shape on it.',
        'chat': 'Two overlapping speech bubbles, one cream and one violet, glossy.',
        'doc': 'A short paper document with a folded corner, a few grey lines and a small gold seal sticker.',
        'logout': 'A rounded violet wooden door slightly open with a golden handle and a small arrow leaving it.',
        'candle': 'A small green and red pair of chart candlesticks standing side by side like toy pillars, glossy.',
    },
    'C': {
        'egg': 'A big cute glossy egg standing upright, cream white shell with soft violet and gold spots, a gentle warm glow, no cracks.',
        'egg-crack': 'The same cute cream egg with violet and gold spots, with a zigzag crack across the middle and tiny golden sparkles peeking out of the crack, wobbling slightly.',
        'phrase': 'A small sheet of cream paper with twelve short empty rounded lines in two columns, a violet pencil lying across it and a little gold padlock sticker in the corner. The lines are blank, no writing.',
        'phone-wallet': 'A chunky rounded smartphone in violet showing a simple purple wallet card and a gold coin on its screen, with a small gold download arrow badge.',
        'signature': 'A golden quill pen signing a small cream scroll with a violet wax seal, a little sparkle at the nib.',
    },
}


def run(batch, items):
    out = os.path.join(RAW, batch)
    os.makedirs(out, exist_ok=True)
    ids = list(items)
    with open(os.path.join(out, 'ids.json'), 'w', encoding='utf-8') as f:
        json.dump(ids, f)
    pf = os.path.join(out, 'prompts.txt')
    with open(pf, 'w', encoding='utf-8') as f:
        for i in ids:
            f.write(f'{items[i]} {STYLE}\n')
    cmd = ['gflow', 'image', 't2i', '--prompts-file', pf, '--model', 'nano-pro', '--aspect', '1:1', '-n', '1', '--out', out, '--jitter', '1-3']
    print('running', batch, len(ids), 'prompts', flush=True)
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    tail = (r.stdout[-1500:] + r.stderr[-1500:]).encode('ascii', 'replace').decode()
    print(r.returncode, tail, flush=True)


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    if a[0] == 'redo':
        allicons = {**ICONS['A'], **ICONS['B'], **ICONS['C']}
        run('redo', {i: allicons[i] for i in a[1:]})
    else:
        run(a[0], ICONS[a[0]])


main()
