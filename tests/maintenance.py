"""Read-only System Rad release comparison. --candidate creates a fresh, isolated ZIP."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT.parents[2]
TOOLS = {'tests/maintenance.py', 'tests/maintenance_test.py', 'tests/positioning-maintenance.php'}
PUBLIC = {'system-rad.php', 'LICENSE', 'INSTALL.md', 'CHANGELOG.md'}
REVIEWED = '2e58c238557621ade2ef7aa2f5026a53a0d339ca'


def check(condition, message):
    if not condition:
        raise SystemExit(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def compare(label, before, after):
    print(label)
    for name in sorted(before.keys() | after.keys()):
        if before.get(name) != after.get(name):
            print('+' if name not in before else '-' if name not in after else 'M', name)


def verify(path, expected):
    with zipfile.ZipFile(path) as package:
        names = package.namelist()
        check(len(names) == len(expected) and set(names) == set(expected), 'Archive inventory differs')
        for name, sha in expected.items():
            check(hashlib.sha256(package.read(name)).hexdigest() == sha, 'Archive mismatch ' + name)
    print(len(expected), 'files,', path.stat().st_size, 'bytes, SHA-256', digest(path))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--checkout', type=Path, default=SITE.parent / 'git/system-rad')
    parser.add_argument('--container', help='DevKinsta PHP container, otherwise use local wp')
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--dry-run', action='store_true')
    modes.add_argument('--candidate', type=Path, help='New private staging directory outside the site and Git')
    modes.add_argument('--verify', type=Path, help='Verify an existing candidate against live files')
    args = parser.parse_args()
    repo = args.checkout.resolve(strict=True)

    def git(*cmd):
        return subprocess.check_output(['git', '--no-optional-locks', '-C', str(repo), *cmd], text=True).strip()

    check(Path(git('rev-parse', '--show-toplevel')).resolve() == repo and git('branch', '--show-current') == 'main', 'Expected main checkout')
    for flag in [[], ['--push']]:
        check(git('remote', 'get-url', *flag, '--all', 'origin') in [
            'https://github.com/GLWalker/system-rad.git', 'git@github.com:GLWalker/system-rad.git'], 'Unexpected origin')
    print('main', git('rev-parse', 'HEAD'))
    # Only previously reviewed source paths and explicitly reviewed maintenance additions.
    reviewed = {}
    for row in git('ls-tree', '-r', REVIEWED).splitlines():
        meta, name = row.split('\t', 1)
        reviewed[name] = meta.split()[-1]
    approved = set(reviewed)
    seed = 'blocks/positioning-laboratory/seed.json'
    check(digest(ROOT / seed) == '4db5a9d690803586ea3deb33646276f34aa220eb332166ea8d35943700b90ea0', 'Review the changed default dataset before distribution')
    legacy = {'blocks/positioning-laboratory/' + x for x in ('registry.json','reference.json')}
    names = ({k for k in approved if not k.startswith('assets/')} - legacy) | TOOLS
    names.update({seed,'blocks/disclosure.css','src/Disclosure.php','src/PositionTechnical.php','tests/positioning-instructions.php'})
    cmd = ['wp', '--path=' + str(SITE)] if not args.container else [
        'docker', 'exec', args.container, 'php8.3', '/usr/local/bin/wp', '--allow-root', '--path=/www/kinsta/public/' + SITE.name]
    audit = r"""
global $wpdb;
use SystemRad\PositionStore as S;
require_once WP_PLUGIN_DIR.'/system-rad/src/Autoloader.php';
SystemRad\Autoloader::register();
S::check($wpdb->query('START TRANSACTION READ ONLY')!==false,'Read-only transaction unavailable');
S::check(get_option('sr_positions_v') && !get_option('sr_positions_fallback') && S::latest(),'Active rights ledger required');
$files=[];
foreach(S::seed() as $id=>$r){
    S::validate($id,$r,true);
    foreach(['positioning'=>$r['images'],'radiographs'=>S::films($r['reference'])] as $kind=>$media){
        foreach($media as $i){
            S::check(empty($i['managed']) && empty($i['attachment']) && empty($i['libraryOnly']) &&
                S::mediaAllowed($i['sha256']) && S::mediaDecision($i,$kind==='radiographs',true)[1]==='','Restricted media '.$id);
            $files[S::ROOT.$kind.'/'.$i['path']]=$i['sha256'];
            if(isset($i['thumbnail']))$files[S::ROOT.'positioning/thumbnails/'.$i['thumbnail'].'.jpg']=$i['thumbnail'];
        }
    }
}
$wpdb->query('ROLLBACK');
echo json_encode($files,JSON_THROW_ON_ERROR);
"""
    assets = json.loads(subprocess.check_output(cmd + ['--skip-plugins','--skip-themes','eval',audit]))
    check(assets and all(k.startswith(('assets/media/anatomy/positioning/', 'assets/media/anatomy/radiographs/')) for k in assets), 'Unexpected seed media path')
    # Decorative section defaults are independent of the positioning rights ledger.
    assets.update({
        'assets/media/scientific-headings/rad-atom.webp': '3715609b64ce4984821e84174a1ed6518e4c3625c106a2f7e19e3715af64b098',
        'assets/media/scientific-headings/rad-study.webp': '2b78ae34a183523c748595fe565d5053ffc5d26bcbb93937c1814bbf38521aa9',
        'assets/media/scientific-headings/rad-upper.webp': 'ae9e7f252eabf9170d0ca20b641eb2f705c489c6e84f9c6c417a40b565f62df2',
    })
    names.update(assets)
    live = {}
    for k in sorted(names):
        path = ROOT / k
        check(path.resolve(strict=True) == path and path.is_file(), 'Unsafe or missing ' + k)
        live[k] = digest(path)
        if k in assets:
            check(live[k] == assets[k], 'Asset identity mismatch ' + k)
        elif k.endswith(('/registry.json','/reference.json','.glb','.png','.jpg','.jpeg','.webp')):
            check(reviewed[k] == git('hash-object','--no-filters',str(path)), 'Media or evidence needs new review ' + k)
    for folder in ['assets','src','blocks','tests']:
        for path in (ROOT / folder).rglob('*'):
            if path.is_file() and path.relative_to(ROOT).as_posix() not in names:
                print('Excluded',path.relative_to(ROOT))
    staged = {}
    for name in git('ls-files').splitlines():
        path = repo / name
        check(path.resolve() == path and path.is_file(), 'Checkout path missing or unsafe ' + name)
        staged[name] = digest(path)
    compare('Checkout to live', staged, live)
    expected = {'system-rad/'+k:v for k,v in live.items() if k in PUBLIC or k.startswith(('blocks/','src/','assets/'))}
    accepted = repo.with_suffix('.zip')
    if accepted.exists():
        with zipfile.ZipFile(accepted) as z:
            compare('Installed release archive to candidate', {k:hashlib.sha256(z.read(k)).hexdigest() for k in z.namelist()},expected)
    print(len(live),'repository files,',len(assets),'media,',len(expected),'distribution files')
    if args.verify:
        verify(args.verify,expected)
    if args.candidate:
        dest = args.candidate.resolve()
        check(not any(dest.is_relative_to(p) for p in [SITE,repo.parent]), 'Use a new private directory outside WordPress and Git')
        dest.mkdir(mode=0o700,exist_ok=False)
        path = dest / 'system-rad.zip'
        with zipfile.ZipFile(path,'x',zipfile.ZIP_DEFLATED) as z:
            for name in sorted(expected):
                z.write(ROOT / name.split('/',1)[1],name)
        verify(path,expected)


if __name__ == '__main__':
    main()
