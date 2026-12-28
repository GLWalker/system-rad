<?php
declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Restrict directory records and practice to the selected publishing region. */
final class Regional {
	public const LABELS = [
		'hand-wrist' => 'Hand & Wrist', 'fingers' => 'Fingers', 'thumb' => 'Thumb',
		'hand' => 'Hand', 'wrist' => 'Wrist', 'forearm' => 'Forearm', 'elbow' => 'Elbow',
		'humerus' => 'Humerus',
		'shoulder' => 'Shoulder',
		'scapula' => 'Scapula',
		'clavicle' => 'Clavicle',
		'ac-joints' => 'AC Joints',
		'toes' => 'Toes',
		'foot' => 'Foot',
		'calcaneus' => 'Calcaneus',
		'ankle' => 'Ankle',
		'tibia-fibula' => 'Tibia and Fibula',
		'knee' => 'Knee',
	];
	public const FAMILIES = [
		'humerus' => 'shoulder-girdle',
		'shoulder' => 'shoulder-girdle',
		'scapula' => 'shoulder-girdle',
		'clavicle' => 'shoulder-girdle',
		'ac-joints' => 'shoulder-girdle',
		'toes' => 'foot-ankle',
		'foot' => 'foot-ankle',
		'calcaneus' => 'foot-ankle',
		'ankle' => 'foot-ankle',
		'tibia-fibula' => 'lower-leg',
		'knee' => 'lower-leg',
	];
	private const FILES = [
		'shoulder-girdle/ac-joints-left-anterior.png' => 'f45d57759e7b50dbfe3592eb633aef7598f90ed8a2abf292f50fd8ab6c23e433',
		'shoulder-girdle/ac-joints-left-lateral.png' => '10a12a5854f2a3f9eb0b5272b9be9544c8e61faaedb54570db3ae088d3c5a48b',
		'shoulder-girdle/ac-joints-left-medial.png' => '55689fa3c0f620c4f08d1bdb4b6c2edf10f65cafdbdfe38e590f25923eb3465d',
		'shoulder-girdle/ac-joints-left-posterior.png' => 'd989f6e3b4117eb323698494236092032331e3ec674c8937886f0422c8d8287b',
		'shoulder-girdle/ac-joints-right-anterior.png' => 'f7a138f4433eb39b950d886ae8cb15effa2605ec56e996951b1df0785c9728f3',
		'shoulder-girdle/ac-joints-right-lateral.png' => '3dba53de74c7fb3f6498784232d80fefb7ed0f8c39e28907e8e9b54038d3a959',
		'shoulder-girdle/ac-joints-right-medial.png' => 'ee523afa0654792734f9d87dafc34cff0c3922ea09fdcc83407c9e3df5d25c54',
		'shoulder-girdle/ac-joints-right-posterior.png' => 'c849d99e4fae2620c4e00efc5941f7173e198b53204105ea533a57c01dc5ac1a',
		'shoulder-girdle/clavicle-left-anterior.png' => '7566791b602e26df621c14670b593a51e00788cd2011a237f8b6f609d0cf510f',
		'shoulder-girdle/clavicle-left-lateral.png' => 'ff85fb917467ce3c3a7c0140cf61f99aa6a85568d11dbba71b6792fb0d0a6309',
		'shoulder-girdle/clavicle-left-medial.png' => 'c8524637b1175358d940cf1a9dee86950563c710d800162c8dc43358caad1674',
		'shoulder-girdle/clavicle-left-posterior.png' => '642f4245d2a493448e5dfa0fdfa6b3f4a0720a2bb28d92c243d5635f36bde275',
		'shoulder-girdle/clavicle-right-anterior.png' => '6642f7c9692189747bd542916194436a00999af370438a28d8b41403fa9c16b1',
		'shoulder-girdle/clavicle-right-lateral.png' => 'cfd02dc05c804220cf8161d30ec8cbf0c7dc3e8e8366bd9b88042784684da911',
		'shoulder-girdle/clavicle-right-medial.png' => '80e2f03a295d5c511efce3744d6f27a024d9fb468858623a0f93610ff9088159',
		'shoulder-girdle/clavicle-right-posterior.png' => '3c7cf47474e1e2a5801fac22c68dd97dd32d5576853e2f8511e98eb04aca1fe4',
		'shoulder-girdle/humerus-left-anterior.png' => 'cb59db1ecacb223a62faa3c22ebdfd9c7b3db5528f496afe890128ca4bd7bf6b',
		'shoulder-girdle/humerus-left-lateral.png' => '975541aa38e293d45194ff82d8f89d657b80a88ed86dca49c3df9a27e6180793',
		'shoulder-girdle/humerus-left-medial.png' => 'c3b0c30e4f1b49f3e038ea4a95222fc6bb9ef5bf272a6a3ac152c7cd7c88008a',
		'shoulder-girdle/humerus-left-posterior.png' => '759906351233cc10389f3f50f087842e6fd9641b1ee9c1fd6014f4c9adb553d3',
		'shoulder-girdle/humerus-right-anterior.png' => 'c6810ea41896f791cd05b6760cf6e7bdc9f1aa0c00aa5bb36ed9b5d205c4add1',
		'shoulder-girdle/humerus-right-lateral.png' => 'd3110ade6b97131c45e7fe3d640363b80832cdd0e6bc38f012b13e6fe3fc3ccf',
		'shoulder-girdle/humerus-right-medial.png' => '3f9939197370f337b00b44ede69a934e738c63f8943b6851f9c3af3db9de2a7d',
		'shoulder-girdle/humerus-right-posterior.png' => '1d3152377febe13e768b12fc733c952be4f883260c591e879f064cb17a4ef9b8',
		'shoulder-girdle/left.glb' => '54290934324755b9e1cc115799703fa08fc7f956ffb9b76eba62385077f7a0ac',
		'shoulder-girdle/left.json' => '1a4dd5ab5a3bf06511bedfb847ef1d8a2e1bdff67ce8945fba94a970799e8b20',
		'shoulder-girdle/right.glb' => 'a3368aa6dd30ec877599a384561cf8633aab8fd9e5653f087e1692d93ce0e693',
		'shoulder-girdle/right.json' => '039a1b84a727e5d828cda1aa8d5d3f52b98f6f9a2dd2fa14041ec704cc60c978',
		'shoulder-girdle/scapula-left-anterior.png' => '44bb4946557dc2d3f5542ee1160b2ee3870a85f74f2ecea8cbc4a6c7067400cd',
		'shoulder-girdle/scapula-left-lateral.png' => '9c83e8795a4d8460d51ae0b335e4ba88c77aaf3daa452469bb08ca1d6c406af1',
		'shoulder-girdle/scapula-left-medial.png' => '6bfca5584860463640653b38c1b560469ae8e56c9423edc45d0ad7247e3382c0',
		'shoulder-girdle/scapula-left-posterior.png' => '9ed71d6f0a0b0dfc83b67260b2a1de913c8ea5e61a05600c41dfc0d1b9201999',
		'shoulder-girdle/scapula-right-anterior.png' => '2ddd5cee1832554383267b42af2f8d908aac04721e44e4bfe4503483685b7732',
		'shoulder-girdle/scapula-right-lateral.png' => '07974a633b8e32d47b0aafc7cd243c8e470faace8ceb0fec961263d9f31ff6d9',
		'shoulder-girdle/scapula-right-medial.png' => '71540dfa1bf5edfc52240fed78f4ca89a7cce03a32e451a1edf5d0128b64cd8b',
		'shoulder-girdle/scapula-right-posterior.png' => '11ceb0a6810b00ae63eb3e8d78bcd23d969abb673c137ba50b12009da846f5ba',
		'shoulder-girdle/shoulder-left-anterior.png' => '22c4319b4178017ee48a904bdd9025c59561b3fa1ca0a5153e47652de3903a10',
		'shoulder-girdle/shoulder-left-lateral.png' => 'afd4a0d489e4813fa886a69e93d8a4f5de268a8366a9cd9052fae5dd5bd71c1b',
		'shoulder-girdle/shoulder-left-medial.png' => '7332e20e3edb445df53047346ef15c5f6fdd3005faa9743042637248f59ada8a',
		'shoulder-girdle/shoulder-left-posterior.png' => '95f46fdcf74d8e7982db3082402d4a918239a770c814bece850b648b50bab144',
		'shoulder-girdle/shoulder-right-anterior.png' => '49fb33a886f2c26c3b72b26eb79c079abb8f711fc9e27e898db89259b86c0bf7',
		'shoulder-girdle/shoulder-right-lateral.png' => '333e33b68298e068401b5d266b9a561e9a2a520b59f7ef6e18e2548dc2d40ea0',
		'shoulder-girdle/shoulder-right-medial.png' => 'c0804e6c68d76c05513948cf09a6ed73e4e066e939d9b78bc5e4e6a14a807e6b',
		'shoulder-girdle/shoulder-right-posterior.png' => '66e61b1a35d78c2fa64619ca8607bc593ce59c8f803b44714d7c76305be194fc',
		'foot-ankle/ankle-left-anterior.png' => '35d15a844850b17c22d316d7f9b5aaa6160fe216a2a00f9b48506c06900a44a9',
		'foot-ankle/ankle-left-lateral.png' => '65fd4ea19474523683e5b8aafc6318b8317ba4e3ac5818423b93b9717804f375',
		'foot-ankle/ankle-left-medial.png' => 'c9737a4efc03bdceecea23bfae920b28d637a83460b4b89dd892c42f241bdef9',
		'foot-ankle/ankle-left-posterior.png' => '046030832fb0c29c80b076dce6b39884c5e86e25d7e6d7d6fe1382ad8fc748ab',
		'foot-ankle/ankle-right-anterior.png' => 'bd01b088a70e629508ec45529aeec6bfeb3f5374286bdf3aedba7c0c25d13230',
		'foot-ankle/ankle-right-lateral.png' => '9fe6911dc7696312aac33d8e93a2f9e6a3b69ddff5449fad5c36b69c15ef0eee',
		'foot-ankle/ankle-right-medial.png' => '8ed0a366dba7b509b68c7714202744264e7b828a79c10d8ab10583a3cdf5306b',
		'foot-ankle/ankle-right-posterior.png' => '0e1ee90c88b65a8b52c3c3d87c43bbbd22f180848ec4d56e77b4a23dff8ecc5f',
		'foot-ankle/calcaneus-left-lateral.png' => '3ad5b1873d4b19edccb10a13d0973b4daea735a2f8fec9748668c8da32bb7857',
		'foot-ankle/calcaneus-left-medial.png' => '1fe9bd67a031a5708d5197fbc20faa284c163231359ab6120e5a9bfb0147bdc2',
		'foot-ankle/calcaneus-left-plantar.png' => '63705ab0eba0c8c35b5d81754574065547bf815a22ec140ee3d90a4f443050f0',
		'foot-ankle/calcaneus-left-posterior.png' => 'ba7fca35cf3dc565560570662a6b0e6b9e731f7a06d15809fd4ecff3f2945b15',
		'foot-ankle/calcaneus-right-lateral.png' => '1fbfa07739f80e32f79988261b14bf05cc6f4fc03b1c97fe93666dfef1c7c35a',
		'foot-ankle/calcaneus-right-medial.png' => 'a2b2227e3c4ec94eb9ada4e3c71c995618fbbd7d1448c543b792d6a1e48fde10',
		'foot-ankle/calcaneus-right-plantar.png' => 'f99ef40dee886564aece0747739f3a978ecde9db933ea57702eb3e6006a90220',
		'foot-ankle/calcaneus-right-posterior.png' => 'c4f5b3c10d8167e875ebdaeb08df5bbd4202ed6991f33278c062b7201d1661c8',
		'foot-ankle/foot-left-dorsal.png' => '7fb27e727b3448c6a0029a4fe666961484f65c9967c8d978b85705571886a73a',
		'foot-ankle/foot-left-lateral.png' => 'ea675ea476ac82603bc1eac89e1d3cba13049bddfdfee59238a55975565128a1',
		'foot-ankle/foot-left-medial.png' => '8f612133bae0145a8f5e12555cd490fd79c8079b3249acb1c6f7da033b1039db',
		'foot-ankle/foot-left-plantar.png' => 'ba19452cd4dad0680910005cc20cb33e49763d12f298587f40edfe243f43af02',
		'foot-ankle/foot-right-dorsal.png' => 'e137c6552c31a5344bacda7f037985384367501105e81d8cb404357f490135d4',
		'foot-ankle/foot-right-lateral.png' => '178d4c238318b347337368a985d660be8d39bae15f6508af6a5abaa7b48fb0d7',
		'foot-ankle/foot-right-medial.png' => '74be009c73d8272a0e9c2cf27202b995853234d61db4718157f612c667fc16b2',
		'foot-ankle/foot-right-plantar.png' => '4b337d3ab06a189c37d302fad969b74b6aa7b594bbfef5691705f2beadfba59b',
		'foot-ankle/left.glb' => 'fadd3aff218bdee958ce9e402050747cd5e3d804a6ddc6c30ecbcb0dcf40eebe',
		'foot-ankle/left.json' => '21166457726fb79b42d4771a2acc8de4330a1ad48225949541f069b685520880',
		'foot-ankle/right.glb' => 'ef341b6489188598114ac30cc61d958930b0827b1c951993019ac3a9f45e2757',
		'foot-ankle/right.json' => '6f838d8208b36808373d21d4003786d280185bd49da87032c576bd7a57e8b941',
		'foot-ankle/toes-left-dorsal.png' => 'd6662a437108bf07267eed8aecb6f8db39527f5240263526fa29a5d1207a007b',
		'foot-ankle/toes-left-lateral.png' => 'cb299921b4d871141bf40354068102b64d0464bf2707a36b215efa95fe3bb9a5',
		'foot-ankle/toes-left-medial.png' => '68f15e80b05950f3319803e66d1f800914ce47042a7501e5a1b6ecdc6e56fc8f',
		'foot-ankle/toes-left-plantar.png' => '9459157a51ed53a34f027c1b294029cb7351e5efbef77d3f38118c3c60edc0ea',
		'foot-ankle/toes-right-dorsal.png' => '7ef2d8a831faaae3d231ff6e38b3098b6e9fd434f089536e2a8a8f741bec7f5b',
		'foot-ankle/toes-right-lateral.png' => 'e180bd8e5c0bbe9bdc59c9369c80cab98fa9c4e143d9025f4e4d007a99776b1f',
		'foot-ankle/toes-right-medial.png' => '224cdab79dd7ded7fdcf557eeb27f5d3b7e352d4aeebee997534f80a5a98d757',
		'foot-ankle/toes-right-plantar.png' => '9fa25ab3d17e575760e9c4cf875edb975e952ac3a33f16a1001c6a176300576c',
		'lower-leg/knee-left-anterior.png' => '81c434396b2b68fb7d81092c4e6463c7a58482bfdd651701284b62fc49259d27',
		'lower-leg/knee-left-lateral.png' => '7f793cb00107471404fddbd1b7fd3c862c2c8bac25563b99f40459fffd2db7ee',
		'lower-leg/knee-left-medial.png' => '309bf4a7cb512d2b3aedf0faa27c98cbd53b7c48c595f94abb196dc3475f0f52',
		'lower-leg/knee-left-posterior.png' => 'cd06b03ef3bdcbbd8061f7c9b4b99a81a76e8cd7e471ea2867596e171a8ab85b',
		'lower-leg/knee-right-anterior.png' => '05a15cef38eccb1a33ec47d2a8650a1bb036111629b8afdf882384f77f4e28af',
		'lower-leg/knee-right-lateral.png' => '625eddc35b8d1988b511cafbcf2e90ca167cb6e3b01858fb1c0ded910c72759d',
		'lower-leg/knee-right-medial.png' => 'e9efc0703b07548273e00322a1f70b135350dad334919b1626a876b7240a9f05',
		'lower-leg/knee-right-posterior.png' => '61ce77602314ae59a8cbeb538f99d3f830626852ff716b624bbdbd6fb0eff04f',
		'lower-leg/left.glb' => '838ed0a2b4f7291926addef72d5ef66d2ac527312e8a7a5a7c6db846430b1c1f',
		'lower-leg/left.json' => 'e23bee0b721cedd49bae6006f474015dc53b8ce684a2e5d34644f010853ad311',
		'lower-leg/right.glb' => '0de756a2f00e2ca6d8d1f84b961a69b24e45e77a19d9013d6c227554267f82d5',
		'lower-leg/right.json' => '2b16c43387ee9a277029013bf3ba2e2b8af308848c681f4ca0f2031dbe313fef',
		'lower-leg/tibia-fibula-left-anterior.png' => 'ca0199828d4b7b281a12e8e4954fd3daa71388de39ab2249b9fc6f407c13613b',
		'lower-leg/tibia-fibula-left-lateral.png' => '89ab381aad2499c964cb41d6af76bce397d12c60ed8f4e824936f291a0928a0b',
		'lower-leg/tibia-fibula-left-medial.png' => 'a0ce1c66461e05b0bdf3d9494ee025e57dbdd18789a1715ca15de1effda98fb9',
		'lower-leg/tibia-fibula-left-posterior.png' => 'cc03cb17d61bf8e85c244d8299075049818eb13c737e9db8afd4f6c3c19502db',
		'lower-leg/tibia-fibula-right-anterior.png' => '6c0e5d535f37e1174ccb24ac8c5456c909928374656306e3dfb670e85ba2242e',
		'lower-leg/tibia-fibula-right-lateral.png' => '362a4b17fe94c128c66ddc4bfba0a0ab629fde13dbe1eebb4dedf8dabbb038ab',
		'lower-leg/tibia-fibula-right-medial.png' => 'bb885f47e30e404db1213ed192d0205ef8d703b87b20ad5eb4c7a027e457b669',
		'lower-leg/tibia-fibula-right-posterior.png' => '5ef713b968ab2fa1ec546683085616e016bf782ac82e4e0e4ba65e3e9bd81f01',
		'elbow-left-anterior.png' => '243f40bf706ace9371f2a17701272889424400a05b206cce91e84643f81d15e0',
		'elbow-left-lateral.png' => 'cd5935ff6ec567002e0013e3dcb05713efed0c2f54fec18ecbe58c35e3e5cec9',
		'elbow-left-medial.png' => 'b2e2acc71f3294948c575f172b903fd7e604de1c242ed04011b7bcf36c6f1db4',
		'elbow-left-posterior.png' => '8d5d366d020f6379fc6c3334095d168f6e444f2f21a25c0e7945fbe84584bcf6',
		'elbow-right-anterior.png' => 'fbff8457ee0bd66d16db56b4960aaeaa9982bfc1546678b13c59c77ca1c2e1c6',
		'elbow-right-lateral.png' => 'a20c0b5cc9bada6229f1e8d9a317b9c88bc7a41998511ac4e8f8e229f684c832',
		'elbow-right-medial.png' => '7e7bc072703cd454a1bede5423cdfb9429e5bd3db35ff1147f7b054e26901155',
		'elbow-right-posterior.png' => 'b5f1db614336ccdd4a1e82e3bca85453c430d43f67c4ebf459efbc04b372018e',
		'forearm-left-anterior.png' => 'ede29aa51ea0d8407772e6c633542c8086b85efd077bf23e9557c96a7a0fb94a',
		'forearm-left-lateral.png' => '182c22e72d03b0078f42d829a1dfefbed8420bcdfcac8490c0e4b6779e5d3f65',
		'forearm-left-medial.png' => 'f1a03fdc628ed3d89a87251281b68a686046f581eb661ccd9f9567064b3e4115',
		'forearm-left-posterior.png' => 'ddf803da455dddae2eb20c03350983ad00584815eee17328f03f3cf20d44e94e',
		'forearm-right-anterior.png' => '44049422ecd8503a6e3a1366a74d841e782ca84f050e6b2b501ea747ef295321',
		'forearm-right-lateral.png' => '182426c8be53e0e8e113b214e3b12276d538cf48d0c5296600472f7e76f73060',
		'forearm-right-medial.png' => '31d7f7fa76c7267022040cfdf0e4558d14ee3b58bcd6d474b54d2cd1825bca18',
		'forearm-right-posterior.png' => '9c4b6aa2c33e7e9bf6bd4c57c6f7a9defe2d4672748a0c5e60f2ec12c79b4b29',
		'left.glb' => 'ab0d5d1641342dc63c79e7e5546eacc2b117c28f83131ae12df425f643ff516e',
		'left.json' => '3217af5926b33bb74af3bff5ce99f4aabcb9e6de2352d5cc7403428600d3fd4f',
		'right.glb' => '2991e01d3a72c0b3e98b7b5d18dfe3eb661249afd28be77194825aaaed815437',
		'right.json' => 'fce14d7c29f755bcc68fc868d21cb934a9545154261872528a053ca49b1cf327',
	];
	private string $region;
	private bool $arm;
	private HandWrist $hand;

	public function __construct( string $region ) {
		if ( ! isset( self::LABELS[ $region ] ) ) {
			throw new \InvalidArgumentException();
		}
		$this->region = $region;
		$this->arm = self::arm( $region );
		$this->hand = new HandWrist();
	}

	public static function arm( string $region ): bool {
		return isset( self::FAMILIES[ $region ] ) || in_array( $region, [ 'forearm', 'elbow' ], true );
	}

	public static function accepts( string $region, string $key ): bool {
		if ( isset( self::FAMILIES[ $region ] ) && preg_match( '~\A(?:plate|still)/(?:right|left)/([a-z]+)\z~D', $key, $matches ) ) {
			return in_array( $matches[1], self::views( $region ), true );
		}
		return isset( self::LABELS[ $region ] ) && ( self::arm( $region )
			? 1 === preg_match( '~\A(?:(?:catalog|practice|geometry|joints|landmarks)/(?:right|left)|(?:plate|still)/(?:right|left)/(?:anterior|posterior|medial|lateral))\z~D', $key )
			: HandWrist::valid_request( $key ) );
	}

	public static function views( string $region ): array {
		return match ( $region ) {
			'humerus' => ['anterior', 'posterior', 'lateral', 'medial'],
			'shoulder' => ['anterior', 'posterior', 'lateral', 'medial'],
			'scapula' => ['posterior', 'anterior', 'lateral', 'medial'],
			'clavicle' => ['anterior', 'posterior', 'lateral', 'medial'],
			'ac-joints' => ['anterior', 'posterior', 'lateral', 'medial'],
			'toes' => ['dorsal', 'plantar', 'lateral', 'medial'],
			'foot' => ['dorsal', 'plantar', 'lateral', 'medial'],
			'calcaneus' => ['lateral', 'medial', 'plantar', 'posterior'],
			'ankle' => ['anterior', 'posterior', 'medial', 'lateral'],
			'tibia-fibula' => ['anterior', 'posterior', 'lateral', 'medial'],
			'knee' => ['anterior', 'posterior', 'lateral', 'medial'],
			default => self::arm( $region ) ? [ 'anterior', 'posterior', 'lateral', 'medial' ] : [ 'dorsal', 'palmar', 'radial', 'ulnar' ],
		};
	}

	private function bytes( string $key ): string {
		$family = self::FAMILIES[ $this->region ] ?? '';
		if ( $family ) {
			$key = $family . '/' . $key;
		}
		if ( ! isset( self::FILES[ $key ] ) ) {
			throw new \InvalidArgumentException();
		}
		$path = dirname( __DIR__, 2 ) . '/blocks/skeletal-anatomy-laboratory/' . ( $family ? '' : 'forearm-elbow/' ) . $key;
		if ( ! is_file( $path ) || is_link( $path ) || ! is_readable( $path ) ) {
			throw new \UnexpectedValueException();
		}
		$bytes = file_get_contents( $path );
		if ( false === $bytes || ! hash_equals( self::FILES[ $key ], hash( 'sha256', $bytes ) ) ) {
			throw new \UnexpectedValueException();
		}
		return $bytes;
	}

	private function arm_data( string $side, string $type ): array {
		$data = json_decode( $this->bytes( "$side.json" ), true, 64, JSON_THROW_ON_ERROR );
		$prefix = '';
		if ( isset( self::FAMILIES[ $this->region ] ) ) {
			$data = $data[ $this->region ];
			$prefix = self::FAMILIES[ $this->region ] . '/';
		}
		if ( $data['catalog']['side'] !== $side || self::FILES[ $prefix . "$side.glb" ] !== $data['catalog']['items'][0]['sha'] ) {
			throw new \UnexpectedValueException();
		}
		return $data[ $type ];
	}

	public function snapshot( string $side ): array {
		$data = $this->arm ? $this->arm_data( $side, 'catalog' ) : $this->hand->snapshot( $side );
		$data['region'] = $this->region;
		if ( ! $this->arm ) {
			$data['items'] = array_values( array_filter( $data['items'], function ( $item ) use ( $side ) {
				$digit = in_array( $item['group'], [ 'Phalanges', 'Metacarpals' ], true );
				$thumb = $digit && str_ends_with( $item['id'], "-i.$side" );
				return match ( $this->region ) {
					'fingers' => $digit && ! $thumb,
					'thumb' => $thumb,
					'hand' => ! $item['cropped'],
					'wrist' => $item['cropped'] || 'Carpals' === $item['group'],
					default => true,
				};
			} ) );
		}
		return $data;
	}

	private function subset( string $side, string $type ): array {
		$data = $this->arm ? $this->arm_data( $side, $type ) : $this->hand->$type( $side );
		$ids = array_column( $this->snapshot( $side )['items'], 'id' );
		$data['items'] = array_values( array_filter( $data['items'], function ( $item ) use ( $ids ) {
			if ( $this->arm && ! in_array( $item['membership'] ?? $item['scope'], [ 'both', $this->region ], true ) ) {
				return false;
			}
			return ! array_diff( $item['participants'] ?? [ $item['parent'] ], $ids );
		} ) );
		return $data;
	}

	public function joints( string $side ): array {
		return $this->subset( $side, 'joints' );
	}

	public function landmarks( string $side ): array {
		return $this->subset( $side, 'landmarks' );
	}

	public function practice( string $side ): array {
		if ( $this->arm ) {
			return $this->arm_data( $side, 'practice' );
		}
		$ids = array_column( $this->snapshot( $side )['items'], 'id' );
		return array_values( array_filter( $this->hand->practice( $side ), static fn( $row ) => in_array( $row['target'], $ids, true ) ) );
	}

	public function geometry( string $side ): string {
		return $this->arm ? $this->bytes( "$side.glb" ) : $this->hand->geometry( $side );
	}

	public function plate( string $side, string $view ): string {
		return $this->arm ? $this->bytes( "{$this->region}-$side-$view.png" ) : $this->hand->plate( $side, $view );
	}
}
