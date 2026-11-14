tool
class_name EnemyInvulnerable
extends Enemy

func stomped(count: int):
	AudioPlayer.play_sound(AudioPlayer.BINK)
	if animated_sprite.frames.has_animation("Bounce"):
		animated_sprite.play("Bounce")
