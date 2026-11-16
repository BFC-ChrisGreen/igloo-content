using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// Room conventions shared by every Igloo game.
    /// Bearings are in degrees, 0 = front of the room, clockwise seen from above.
    /// Unity's forward (+Z) is the front, so bearing 90 is +X.
    /// Equirect: u = 0.5 is the bearing set by yaw, u grows clockwise; v = 0.5 is eye level, v = 1 is straight up.
    /// The equirect shader (IglooEquirect.shader) uses the same formulas; keep them in step.
    /// </summary>
    public static class IglooMath
    {
        /// <summary>Unit direction for a bearing and an elevation (degrees above eye level).</summary>
        public static Vector3 Direction(float bearingDeg, float elevationDeg = 0f)
        {
            float lon = bearingDeg * Mathf.Deg2Rad;
            float lat = elevationDeg * Mathf.Deg2Rad;
            float c = Mathf.Cos(lat);
            return new Vector3(c * Mathf.Sin(lon), Mathf.Sin(lat), c * Mathf.Cos(lon));
        }

        /// <summary>Point at a bearing, a horizontal distance from the centre and a height relative to eye level.</summary>
        public static Vector3 Place(float bearingDeg, float distance, float height = 0f)
        {
            float lon = bearingDeg * Mathf.Deg2Rad;
            return new Vector3(Mathf.Sin(lon) * distance, height, Mathf.Cos(lon) * distance);
        }

        /// <summary>Rotation that faces the centre of the room from a point at this bearing.</summary>
        public static Quaternion FaceCentre(float bearingDeg) => Quaternion.Euler(0f, bearingDeg + 180f, 0f);

        /// <summary>Bearing (0..360) of a direction, ignoring height.</summary>
        public static float Bearing(Vector3 dir)
        {
            float b = Mathf.Atan2(dir.x, dir.z) * Mathf.Rad2Deg;
            return b < 0f ? b + 360f : b;
        }

        /// <summary>Equirect (u, v) in 0..1 to a world direction. yawDeg is the bearing shown at the centre of the image.</summary>
        public static Vector3 UVToDirection(float u, float v, float yawDeg)
        {
            float bearing = (u - 0.5f) * 360f + yawDeg;
            float elevation = (v - 0.5f) * 180f;
            return Direction(bearing, elevation);
        }

        /// <summary>World direction to equirect (u, v). Inverse of UVToDirection.</summary>
        public static Vector2 DirectionToUV(Vector3 dir, float yawDeg)
        {
            dir.Normalize();
            float bearing = Mathf.Atan2(dir.x, dir.z) * Mathf.Rad2Deg - yawDeg;
            bearing = Mathf.Repeat(bearing + 180f, 360f) - 180f;
            float elevation = Mathf.Asin(Mathf.Clamp(dir.y, -1f, 1f)) * Mathf.Rad2Deg;
            return new Vector2(bearing / 360f + 0.5f, elevation / 180f + 0.5f);
        }
    }
}
